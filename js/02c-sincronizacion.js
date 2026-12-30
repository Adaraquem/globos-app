/* GLOBOS — js/02c-sincronizacion.js   (el orden de carga está en index.html)
   Guarda en este navegador y, si hay sesión, mantiene la nube al día. */
'use strict';

/* ---------------------------------------------------------------------------
   2c. SINCRONIZACIÓN
   La app siempre trabaja con la copia de este navegador. Encima de eso:

     - Con cada CAMBIO: se guarda aquí y se anota en "porSubir" qué campo cambió y
       a qué hora. La lista está en el disco: sobrevive a cerrar la app sin red.
     - SINCRONIZAR es una sola llamada: sube lo pendiente y baja lo que cambió en
       la nube desde la última vez. Pasa al abrir, al volver a la app, al volver la
       red, 2 segundos después de cada cambio y cada 5 minutos. Si falla, se
       reintenta cada vez más espaciado (ver "programar" y "_fallo").
     - Los CONFLICTOS los resuelve el servidor, campo por campo: gana el último que
       cambió ese campo, no el último que lo subió. Borrar gana sobre editar.
     - Lo que se sincroniza son los hechos. Si llega algo, la mecánica se rehace desde
       ellos (rebobinarTodo): dos dispositivos con los mismos hechos muestran lo mismo.
       El cálculo también se sube, para analizarlo, pero de otro dispositivo solo se
       usa con los globos que este todavía no tenía.

   La primera vez que un navegador ve una cuenta no hace nada solo: hay que elegir
   con qué globos quedarse (ver 15b-cuenta.js). Desde ahí queda "vinculado".
   --------------------------------------------------------------------------- */

/* --- De la app a las tablas ---
   campo en la app → columna en Postgres (supabase/migrations/). */
const COLUMNAS = {
  globos: {
    id: 'id', nombre: 'nombre', color: 'color', peso: 'peso', material: 'material', periodicidadN: 'periodicidad_n', periodicidadX: 'periodicidad_x',
    padreId: 'padre_id', compensacion: 'compensacion', notaProposito: 'nota_proposito', estadoGlobo: 'estado', creadoEn: 'creado_dia', soltadoEn: 'soltado_dia', base: 'base',
  },
  versiones: {
    desde: 'desde', peso: 'peso', material: 'material', periodicidadN: 'periodicidad_n', periodicidadX: 'periodicidad_x', padreId: 'padre_id',
    compensacion: 'compensacion', estadoGlobo: 'estado', graciaDesde: 'gracia_desde', enEscena: 'en_escena', participa: 'participa', participo: 'participo',
  },
  acciones: {
    id: 'id', globoId: 'globo_id', titulo: 'titulo', nota: 'nota', vence: 'vence', estado: 'estado', completadaEn: 'completada_en', diaLocal: 'dia_local',
    creadaEn: 'creada_en', serie: 'serie', siguienteId: 'siguiente_id',
  },
  motivos: { globoId: 'globo_id', iniciadoEn: 'iniciado_dia', motivo: 'motivo', respondidoEn: 'respondido_en' },
  calculos: {
    id: 'globo_id', altura: 'altura', alturaAmanecer: 'altura_amanecer', rescate: 'rescate', rescateAmanecer: 'rescate_amanecer',
    ultimoRecalculo: 'ultimo_recalculo', graciaDesde: 'gracia_desde', participaba: 'participaba',
  },
  rescates: {
    globoId: 'globo_id', iniciadoEn: 'iniciado_dia', fecha: 'fecha', alturaInicial: 'altura_inicial', diasRequeridos: 'dias_requeridos',
    motivo: 'motivo', terminado: 'terminado', sinRescate: 'sin_rescate',
  },
  ajustes: { parametros: 'parametros', historialParametros: 'historial_parametros', zonaHoraria: 'zona_horaria', horaDeCorte: 'hora_de_corte' },
};
const CAMPOS_OPCIONALES = ['participo', 'serie', 'siguienteId', 'sinRescate'];   // si no valen nada, no están
const CAMPOS_CON_HORA = ['completadaEn', 'creadaEn', 'respondidoEn'];

// Las columnas que dicen de qué fila se habla: no "cambian".
const CLAVES = { globos: ['id'], versiones: ['desde'], acciones: ['id'], motivos: ['globo_id', 'iniciado_dia'], ajustes: [] };
// Columnas que solo tienen sentido juntas: si cambia una, viajan todas. Sin esto, un
// conflicto podría dejar "pendiente" una tarea con fecha de completada.
const JUNTAS = {
  globos: [['periodicidad_n', 'periodicidad_x'], ['estado', 'soltado_dia']],
  versiones: [['periodicidad_n', 'periodicidad_x']],
  acciones: [['estado', 'completada_en', 'dia_local', 'siguiente_id'], ['repite_cada', 'repite_unidad', 'serie']],
  motivos: [['motivo', 'respondido_en']],
  ajustes: [['parametros', 'historial_parametros']],
};

function aFila(tabla, objeto) {
  const fila = {};
  for (const campo in COLUMNAS[tabla]) fila[COLUMNAS[tabla][campo]] = objeto[campo] === undefined ? null : objeto[campo];
  if (tabla === 'acciones') {
    fila.nota = fila.nota || '';
    fila.repite_cada = objeto.repite ? objeto.repite.cada : null;
    fila.repite_unidad = objeto.repite ? objeto.repite.unidad : null;
  }
  return fila;
}
function deFila(tabla, fila) {
  const objeto = {};
  for (const campo in COLUMNAS[tabla]) {
    let valor = fila[COLUMNAS[tabla][campo]];
    if (valor === undefined) valor = null;
    if (valor === null && CAMPOS_OPCIONALES.includes(campo)) continue;
    if (valor !== null && CAMPOS_CON_HORA.includes(campo)) valor = new Date(valor).toISOString();   // Postgres las escribe distinto
    objeto[campo] = valor;
  }
  if (tabla === 'acciones') objeto.repite = fila.repite_cada ? { cada: fila.repite_cada, unidad: fila.repite_unidad } : null;
  if (tabla === 'motivos' || tabla === 'rescates') objeto.id = objeto.globoId + '|' + objeto.iniciadoEn;
  return objeto;
}
// Qué columnas cambian entre dos filas, con sus compañeras. Sin fila anterior, todas.
function columnasDistintas(tabla, antes, fila) {
  const distintas = Object.keys(fila).filter((c) => !CLAVES[tabla].includes(c) && (!antes || !mismoContenido([antes[c]], [fila[c]])));
  for (const juntas of JUNTAS[tabla]) if (juntas.some((c) => distintas.includes(c))) for (const c of juntas) if (!distintas.includes(c)) distintas.push(c);
  return distintas;
}
// Lo que se decidió el día de una versión: en qué se aparta de la anterior.
function decididoEn(versiones, i) {
  return columnasDistintas('versiones', i ? aFila('versiones', versiones[i - 1]) : null, aFila('versiones', versiones[i]));
}

// Lo que devuelve la nube, con la forma en que lo guarda este navegador
function deLaNube(datos) {
  const versiones = {}, diarios = {};
  for (const fila of datos.versiones) (versiones[fila.globo_id] = versiones[fila.globo_id] || []).push(deFila('versiones', fila));
  for (const [globoId, dia, altura] of datos.bitacora) (diarios[globoId] = diarios[globoId] || {})[dia] = altura;
  return {
    globos: datos.globos.map((fila) => Object.assign(deFila('globos', fila), { versiones: versiones[fila.id] || [] })),
    calculos: datos.calculos.map((fila) => Object.assign(deFila('calculos', fila), { diario: diarios[fila.globo_id] || {} })),
    acciones: datos.acciones.map((fila) => deFila('acciones', fila)),
    motivos: datos.motivos.map((fila) => deFila('motivos', fila)),
    rescates: datos.rescates.map((fila) => deFila('rescates', fila)),
    ajustes: datos.ajustes ? deFila('ajustes', datos.ajustes) : null,
  };
}

// ¿Dicen lo mismo? Sin importar el orden de los campos ni si un vacío está escrito.
function mismoContenido(a, b) {
  const ordenar = (clave, v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    const salida = {};
    for (const campo of Object.keys(v).sort()) if (v[campo] !== null) salida[campo] = v[campo];
    return salida;
  };
  return JSON.stringify(a, ordenar) === JSON.stringify(b, ordenar);
}

/* --- El almacén ---
   "vinculo" = { cuenta, correo, dispositivo, porSubir, turno, cursor, desfase, ultimaVez, reemplazar }
     porSubir:   qué cambió. Solo dice QUÉ: el valor se lee de la copia local al enviar.
                   'acciones/a1': { turno: 7, campos: { titulo: 1772380800000 } }   (a qué hora)
                   'calculos/g1': 7      sin campos: la fila entera, y vale la hora del envío
                 El turno sirve para saber si algo volvió a cambiar mientras se enviaba.
     cursor:     hasta qué "revision" de la nube se bajó.
     desfase:    cuánto hay que sumarle al reloj de aquí para tener la hora del servidor.
     ultimaVez:  cuándo se sincronizó bien por última vez.
     reemplazar: true mientras falte subir todo y retirar lo que haya en la nube. */
const CADA_CUANTO = 5 * 60000, TRAS_UN_CAMBIO = 2000, PRIMER_REINTENTO = 5000;
const AlmacenSincronizado = {
  usuario: null,         // quién tiene la sesión abierta ahora: { id, correo }
  problema: null,        // el último error al hablar con la nube
  fallos: 0,             // cuántas veces seguidas ha fallado
  alRecibir: null,       // a quién se le avisa que llegaron cambios (03-estado.js)
  alTerminar: null,      // … y que acabó un intento, bien o mal (15b-cuenta.js)
  _llego: false,
  _trabajo: null,
  _reloj: null,

  vinculo() { return AlmacenLocal._leer('nube', {}); },
  vinculado() { return !!this.vinculo().cuenta; },
  // La sesión es de otra cuenta, o este navegador nunca eligió: hay que preguntar.
  porElegir() { return !!this.usuario && this.vinculo().cuenta !== this.usuario.id; },
  pendientes() { return Object.keys(this.vinculo().porSubir || {}).length; },
  hora() { return Date.now() + (this.vinculo().desfase || 0); },      // la del servidor, para comparar con otros dispositivos

  vincular(usuario, reemplazar) {
    const antes = this.vinculo();
    AlmacenLocal._escribir('nube', {
      cuenta: usuario.id, correo: usuario.correo, dispositivo: antes.dispositivo || nuevoId('d'),
      porSubir: reemplazar ? { todo: 0 } : {}, turno: 1, cursor: 0, ultimaVez: Date.now(), reemplazar: !!reemplazar,
    });
  },
  desvincular() {
    clearTimeout(this._reloj);
    AlmacenLocal._escribir('nube', { dispositivo: this.vinculo().dispositivo });
  },
  // Cambia lo de este dispositivo por lo de la nube, y rehace las alturas. false = no se pudo.
  quedarseConLaNube(usuario, datos) {
    return almacen.recibir(() => {
      guardarLoQueLlego(Object.assign({}, datos, { ajustes: datos.ajustes || AlmacenLocal._leer('ajustes', {}), dispositivo: AlmacenLocal._leer('dispositivo', {}) }));
      this.vincular(usuario, false);
      if (!datos.ajustes) this.anotar({ 'ajustes/': null });      // una cuenta recién estrenada
      if (this.alRecibir) this.alRecibir();
      this.programar(TRAS_UN_CAMBIO);
    });
  },

  /* Al abrir. Devuelve true si llegaron cambios (y entonces hay que rebobinar). Si la nube
     tarda, la app abre con la copia local y lo que llegue se aplica después. */
  async preparar() {
    await AlmacenLocal.preparar();
    if (!nube.disponible()) return false;
    try {
      if (nube.sinRed()) throw new Error('No hay red.');      // si la sesión venció, renovarla tardaría los 6 segundos
      this.usuario = await conLimite(nube.usuario(), 6000);
    } catch (error) {
      if (this.vinculado()) this._fallo(error); else this.anotarProblema(error);
      return false;
    }
    if (!this.usuario) { if (this.vinculado()) this._fallo(sinSesion()); return false; }
    if (this.porElegir()) return false;
    // Una copia recién importada puede ser vieja: cargarEstado la completa antes de subirla.
    if (this.vinculo().reemplazar) { this.programar(TRAS_UN_CAMBIO); return false; }
    this._llego = false;
    await conLimite(this.sincronizar(), 5000).catch(() => {});
    return this._llego;
  },
  anotarProblema(error) {
    this.problema = error;
    console.warn('No se pudo sincronizar:', error);
  },
  programar(ms) {
    clearTimeout(this._reloj);
    this._reloj = setTimeout(() => this.sincronizar(), ms);
  },
  // Sin red se insiste a los 5 s, 15 s, 45 s… hasta cada 5 minutos. Si el servidor dijo que
  // no, o no hay sesión, insistir pronto no sirve.
  _fallo(error) {
    this.anotarProblema(error);
    this.programar(error.rechazado || error.sinSesion ? CADA_CUANTO : Math.min(PRIMER_REINTENTO * Math.pow(3, this.fallos), CADA_CUANTO));
    this.fallos++;
    return false;
  },

  /* Subir lo pendiente y bajar lo nuevo. Devuelve true si salió bien (o si no hay cuenta). */
  sincronizar() {
    if (!this._trabajo) this._trabajo = this._sincronizar().catch((error) => this._fallo(error)).finally(() => { this._trabajo = null; if (this.alTerminar) this.alTerminar(); });
    return this._trabajo;
  },
  async _sincronizar() {
    if (!this.vinculado()) return true;
    clearTimeout(this._reloj);
    await almacen.terminar();                    // lo último que tocaste ya está anotado
    const enviado = this.vinculo(), reemplazar = !!enviado.reemplazar;
    this.usuario = await conLimite(nube.usuario(), 30000);
    if (!this.usuario) throw sinSesion();
    if (this.usuario.id !== enviado.cuenta) throw Object.assign(new Error('La sesión abierta es de otra cuenta.'), { otraCuenta: true });
    const salida = Date.now();
    const datos = await nube.sincronizar(armarCambios(reemplazar ? todoPorSubir() : enviado.porSubir), enviado.dispositivo, reemplazar ? 0 : enviado.cursor || 0, reemplazar, 30000);

    const guardado = await almacen.recibir(() => {
      const v = this.vinculo();
      // Mientras tanto se cerró la sesión o se importó una copia: esta respuesta ya no aplica.
      if (v.cuenta !== enviado.cuenta || (v.reemplazar && !reemplazar)) return;
      if (datos.revision < (v.cursor || 0)) return;      // otra pestaña ya puso algo más nuevo
      // Lo que cambió mientras se enviaba tiene otro turno: se queda para la próxima.
      for (const clave in enviado.porSubir) if (turnoDe(v.porSubir[clave]) === turnoDe(enviado.porSubir[clave])) delete v.porSubir[clave];
      const llego = aplicarLoQueLlego(datos, v.porSubir);
      // El servidor miró su reloj entre la salida y la llegada. Mientras el desfase de antes quepa
      // ahí, no se toca. Así, lo que cambies después de ver algo siempre queda con una hora posterior.
      const llegada = Date.now(), desfase = Math.min(Math.max(v.desfase || 0, datos.ahora - llegada), datos.ahora - salida);
      AlmacenLocal._escribir('nube', Object.assign(v, { cursor: datos.revision, desfase: desfase, ultimaVez: llegada, reemplazar: false }));   // de último: si algo se corta antes, se baja otra vez
      if (!llego) return;
      this._llego = true;
      if (this.alRecibir) this.alRecibir();
    });
    if (!guardado) throw new Error('No se pudo guardar en este dispositivo.');
    this.problema = null; this.fallos = 0;
    if (this.vinculado()) this.programar(this.pendientes() ? TRAS_UN_CAMBIO : CADA_CUANTO);
    return true;
  },

  /* Anota lo que cambió: { clave: [columnas] }, o { clave: null } si es la fila entera. */
  anotar(claves) {
    if (!Object.keys(claves).length || !this.vinculado()) return;
    const v = this.vinculo(), ahora = this.hora();
    v.turno++;
    for (const clave in claves) {
      const antes = v.porSubir[clave];
      if (!claves[clave] || typeof antes === 'number') { v.porSubir[clave] = v.turno; continue; }
      const campos = antes ? antes.campos : {};
      for (const c of claves[clave]) campos[c] = ahora;
      v.porSubir[clave] = { turno: v.turno, campos: campos };
    }
    AlmacenLocal._escribir('nube', v);
    this.programar(TRAS_UN_CAMBIO);
  },

  /* Escribir: se compara con lo que ya había para subir solo lo que cambió de verdad.
     Se anota ANTES de guardar: si la app se cierra en medio, sobra una subida, no falta. */
  _antes(tabla, id) { return AlmacenLocal._leer(tabla, []).find((x) => x.id === id); },
  _guardarHecho(tabla, metodo, elemento) {
    if (this.vinculado()) {
      const antes = this._antes(tabla, elemento.id), columnas = columnasDistintas(tabla, antes && aFila(tabla, antes), aFila(tabla, elemento));
      if (columnas.length) this.anotar({ [tabla + '/' + elemento.id]: columnas });
    }
    return AlmacenLocal[metodo](elemento);
  },
  guardarAccion(accion) { return this._guardarHecho('acciones', 'guardarAccion', accion); },
  guardarMotivo(motivo) { return this._guardarHecho('motivos', 'guardarMotivo', motivo); },
  guardarGlobo(hechos) {
    if (this.vinculado()) {
      const viejas = (this._antes('globos', hechos.id) || {}).versiones || [], claves = {};
      hechos.versiones.forEach((version, i) => {
        const vieja = viejas.find((x) => x.desde === version.desde);
        const columnas = vieja ? columnasDistintas('versiones', aFila('versiones', vieja), aFila('versiones', version)) : decididoEn(hechos.versiones, i);
        if (columnas.length) claves['versiones/' + hechos.id + '|' + version.desde] = columnas;
      });
      this.anotar(claves);
    }
    return this._guardarHecho('globos', 'guardarGlobo', hechos);
  },
  async guardarAjustes(ajustes) {
    const columnas = columnasDistintas('ajustes', aFila('ajustes', AlmacenLocal._leer('ajustes', {})), aFila('ajustes', ajustes));
    if (columnas.length) this.anotar({ 'ajustes/': columnas });
    return AlmacenLocal.guardarAjustes(ajustes);
  },
  guardarRescate(registro) {
    if (this.vinculado() && !mismoContenido(registro, this._antes('rescates', registro.id))) this.anotar({ ['rescates/' + registro.id]: null });
    return AlmacenLocal.guardarRescate(registro);
  },
  guardarCalculo(calculo) {
    if (this.vinculado()) {
      const antes = this._antes('calculos', calculo.id) || {}, claves = {};
      if (!mismoContenido(aFila('calculos', antes), aFila('calculos', calculo))) claves['calculos/' + calculo.id] = null;
      const viejo = antes.diario || {}, nuevo = calculo.diario || {};
      for (const dia of Object.keys(Object.assign({}, viejo, nuevo))) if (viejo[dia] !== nuevo[dia]) claves['bitacora/' + calculo.id + '|' + dia] = null;
      this.anotar(claves);
    }
    return AlmacenLocal.guardarCalculo(calculo);
  },
  eliminarGlobo(id) { this.anotar({ ['globos/' + id]: ['borrado'] }); return AlmacenLocal.eliminarGlobo(id); },
  eliminarAccion(id) { this.anotar({ ['acciones/' + id]: ['borrado'] }); return AlmacenLocal.eliminarAccion(id); },
  eliminarMotivo(id) { this.anotar({ ['motivos/' + id]: ['borrado'] }); return AlmacenLocal.eliminarMotivo(id); },
  eliminarRescate(id) { this.anotar({ ['rescates/' + id]: null }); return AlmacenLocal.eliminarRescate(id); },
  // Importar o borrar todo con la sesión iniciada: la nube queda igual, y los otros dispositivos también.
  async reemplazarTodo(datos) {
    const v = this.vinculo();
    if (v.cuenta) AlmacenLocal._escribir('nube', Object.assign(v, { porSubir: { todo: 0 }, reemplazar: true }));
    return AlmacenLocal.reemplazarTodo(datos);
  },
};
// Lo demás es de este navegador y no pasa por la nube.
for (const metodo of ['leerGlobos', 'leerCalculos', 'leerAcciones', 'leerMotivos', 'leerRescates', 'leerAjustes', 'leerDispositivo', 'guardarDispositivo', 'borrarTodo']) {
  AlmacenSincronizado[metodo] = (valor) => AlmacenLocal[metodo](valor);
}
function sinSesion() { return Object.assign(new Error('La sesión caducó.'), { sinSesion: true }); }
function turnoDe(marca) { return marca && typeof marca === 'object' ? marca.turno : marca; }

/* --- El paquete que se envía ---
   Las filas van completas, y "cambios_en" dice qué columnas cambiaron y a qué hora. Una
   clave cuyo elemento ya no está en la copia local es algo que se quitó. */
function armarCambios(porSubir) {
  const listas = {}, ahora = AlmacenSincronizado.hora(), buscar = (tabla, id) => {
    if (!listas[tabla]) listas[tabla] = new Map(AlmacenLocal._leer(tabla, []).map((x) => [x.id, x]));
    return listas[tabla].get(id);
  };
  const cambios = {
    globos: [], versiones: [], acciones: [], motivos: [], calculos: [], rescates: [], bitacora: [], ajustes: null,
    quitados: { globos: [], acciones: [], motivos: [], rescates: [], bitacora: [] },
  };
  // Sin campos anotados cuentan todas las columnas, con la hora de ahora.
  const conHoras = (tabla, fila, marca, columnas) => {
    const horas = {};
    if (marca && marca.campos) Object.assign(horas, marca.campos);
    else for (const c of columnas || columnasDistintas(tabla, null, fila)) horas[c] = ahora;
    delete horas.borrado;                        // se quitó y volvió: aquí está
    return Object.assign(fila, { cambios_en: horas });
  };
  const ponerVersion = (globo, i, marca) => cambios.versiones.push(conHoras('versiones', Object.assign(aFila('versiones', globo.versiones[i]), { globo_id: globo.id }), marca, decididoEn(globo.versiones, i)));

  for (const clave in porSubir) {
    const corte = clave.indexOf('/'), tabla = clave.slice(0, corte), id = clave.slice(corte + 1), marca = porSubir[clave], [globoId, dia] = id.split('|');
    if (tabla === 'ajustes') {
      const ajustes = AlmacenLocal._leer('ajustes', null);
      if (ajustes) cambios.ajustes = conHoras('ajustes', aFila('ajustes', ajustes), marca);
    } else if (tabla === 'bitacora') {
      const calculo = buscar('calculos', globoId), altura = calculo && calculo.diario ? calculo.diario[dia] : undefined;
      if (altura === undefined) cambios.quitados.bitacora.push({ globo_id: globoId, dia: dia });
      else cambios.bitacora.push({ globo_id: globoId, dia: dia, altura: altura });
    } else if (tabla === 'versiones') {
      const globo = buscar('globos', globoId), i = globo ? globo.versiones.findIndex((x) => x.desde === dia) : -1;
      if (i >= 0) ponerVersion(globo, i, marca);
    } else {
      const elemento = buscar(tabla, id);
      if (!elemento) {
        if (tabla === 'globos' || tabla === 'acciones') cambios.quitados[tabla].push({ id: id });
        else if (cambios.quitados[tabla]) cambios.quitados[tabla].push({ globo_id: globoId, iniciado_dia: dia, hora: (marca.campos && marca.campos.borrado) || ahora });
      } else if (tabla === 'calculos' || tabla === 'rescates') cambios[tabla].push(aFila(tabla, elemento));
      else {
        cambios[tabla].push(conHoras(tabla, aFila(tabla, elemento), marca));
        // Un globo entero va con toda su historia
        if (tabla === 'globos' && !marca.campos) elemento.versiones.forEach((x, i) => { if (!porSubir['versiones/' + id + '|' + x.desde]) ponerVersion(elemento, i); });
      }
    }
  }
  return cambios;
}
function todoPorSubir() {
  const todo = { 'ajustes/': 0 };
  for (const tabla of ['globos', 'acciones', 'motivos', 'rescates', 'calculos']) for (const x of AlmacenLocal._leer(tabla, [])) todo[tabla + '/' + x.id] = 0;
  for (const calculo of AlmacenLocal._leer('calculos', [])) for (const dia in calculo.diario || {}) todo['bitacora/' + calculo.id + '|' + dia] = 0;
  return todo;
}

/* --- Lo que llega ---
   Pone en la copia local las filas que cambiaron en la nube. Lo que siga pendiente de subir
   no se pisa: manda lo de aquí hasta que se suba. Devuelve true si algún hecho cambió. */
function aplicarLoQueLlego(datos, porSubir) {
  const local = AlmacenLocal.leerTodo(), tenia = new Set(local.globos.map((g) => g.id));
  let llego = false;
  // La fila que llega, con lo pendiente de aquí por encima
  const mezclar = (tabla, clave, elemento, fila) => {
    const marca = porSubir[clave];
    if (!elemento || marca === undefined) return deFila(tabla, fila);
    const mia = aFila(tabla, elemento), mezcla = Object.assign({}, fila);
    for (const c of marca.campos ? Object.keys(marca.campos) : Object.keys(mia)) if (c in mia) mezcla[c] = mia[c];
    return deFila(tabla, mezcla);
  };
  // Recorre las filas que llegaron y las pone en la lista (o las saca, si se borraron)
  const recibir = (lista, tabla, filas, claveDe, sirve) => {
    for (const fila of filas) {
      const id = deFila(tabla, fila).id, clave = claveDe(id), i = lista.findIndex((x) => x.id === id);
      if (fila.borrado_en) { if (i >= 0) { lista.splice(i, 1); llego = true; } continue; }
      if (i < 0 && (porSubir[clave] !== undefined || (sirve && !sirve(fila)))) continue;      // se quitó aquí hace un momento, o no tiene dónde ir
      const nuevo = mezclar(tabla, clave, lista[i], fila);
      if (tabla === 'globos') nuevo.versiones = i < 0 ? [] : lista[i].versiones;
      if (i >= 0 && mismoContenido(nuevo, lista[i])) continue;
      if (i < 0) lista.push(nuevo); else lista[i] = nuevo;
      llego = true;
    }
  };

  recibir(local.globos, 'globos', datos.globos, (id) => 'globos/' + id);
  local.globos.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));      // el id empieza por la hora: es el orden de creación
  const globos = new Map(local.globos.map((g) => [g.id, g]));
  for (const fila of datos.versiones) {
    const globo = globos.get(fila.globo_id);
    if (!globo) continue;
    const vieja = globo.versiones.find((x) => x.desde === fila.desde), resto = globo.versiones.filter((x) => x !== vieja);
    const nueva = fila.borrado_en ? null : mezclar('versiones', 'versiones/' + globo.id + '|' + fila.desde, vieja, fila);
    if (nueva ? vieja && mismoContenido(vieja, nueva) : !vieja) continue;
    globo.versiones = (nueva ? resto.concat([nueva]) : resto).sort((a, b) => (a.desde < b.desde ? -1 : 1));
    llego = true;
  }
  const conGlobo = (fila) => !fila.globo_id || globos.has(fila.globo_id);
  recibir(local.acciones, 'acciones', datos.acciones, (id) => 'acciones/' + id, conGlobo);
  recibir(local.motivos, 'motivos', datos.motivos, (id) => 'motivos/' + id, conGlobo);
  if (datos.ajustes) {
    const nuevos = mezclar('ajustes', 'ajustes/', local.ajustes, datos.ajustes);
    if (!mismoContenido(nuevos, local.ajustes)) { local.ajustes = nuevos; llego = true; }
  }
  if (!llego) return false;

  // El cálculo de otro dispositivo solo hace falta para los globos nuevos: su historia de
  // antes de "base" no se puede rehacer.
  const nuevos = deLaNube(datos), esNuevo = (id) => globos.has(id) && !tenia.has(id), sigue = (id) => globos.has(id) && tenia.has(id);
  local.calculos = local.calculos.filter((c) => sigue(c.id)).concat(nuevos.calculos.filter((c) => esNuevo(c.id)));
  local.rescates = local.rescates.filter((r) => sigue(r.globoId)).concat(nuevos.rescates.filter((r) => esNuevo(r.globoId)));
  local.acciones = local.acciones.filter((a) => !a.globoId || globos.has(a.globoId));
  local.motivos = local.motivos.filter((m) => globos.has(m.globoId));
  guardarLoQueLlego(local);
  return true;
}
// Si el navegador está lleno, no se escribe y no avisa: se comprueba. Sin esto se daría por
// bajado algo que no quedó en ninguna parte.
function guardarLoQueLlego(datos) {
  const antes = AlmacenLocal.leerTodo();
  AlmacenLocal.reemplazarTodo(datos);
  const quedo = AlmacenLocal.leerTodo();
  for (const nombre in quedo) if (JSON.stringify(quedo[nombre]) !== JSON.stringify(datos[nombre])) {
    AlmacenLocal.reemplazarTodo(antes);          // que no quede una parte nueva y otra vieja
    throw Object.assign(new Error('No hay espacio en este navegador.'), { sinEspacio: true });
  }
}

// El almacén que usa toda la app. Para pasar a otra implementación se cambia esta línea.
const almacen = conCola(AlmacenSincronizado);
