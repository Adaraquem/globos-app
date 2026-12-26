/* GLOBOS — js/02c-sincronizacion.js   (el orden de carga está en index.html)
   Guarda en este navegador y, si hay sesión, mantiene la nube al día. */
'use strict';

/* ---------------------------------------------------------------------------
   2c. SINCRONIZACIÓN
   La app siempre trabaja con la copia de este navegador. Encima de eso:

     - Al ABRIR: primero se sube lo que estaba pendiente y después se baja todo.
       Mientras quede algo sin subir no se baja nada, para no pisarlo.
     - Con cada CAMBIO: se guarda aquí, se anota en "porSubir" y se sube a los
       2 segundos. La lista está en el disco: sobrevive a cerrar la app sin red.
     - Lo que baja son los hechos y la caché del cálculo. Después de bajar, la
       mecánica se rehace desde los hechos (rebobinarTodo), así que dos
       dispositivos con los mismos hechos muestran lo mismo.

   La primera vez que un navegador ve una cuenta no hace nada solo: hay que elegir
   con qué globos quedarse (ver 15b-cuenta.js). Desde ahí queda "vinculado".

   Falta para la fase 3: enterarse de los cambios sin recargar, bajar solo lo nuevo
   y resolver conflictos campo por campo. Hoy gana el último que subió la fila.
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

function aFila(tabla, objeto) {
  const fila = {};
  for (const campo in COLUMNAS[tabla]) fila[COLUMNAS[tabla][campo]] = objeto[campo] === undefined ? null : objeto[campo];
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
  return objeto;
}
function filaDeAccion(a) {
  return Object.assign(aFila('acciones', a), { nota: a.nota || '', repite_cada: a.repite ? a.repite.cada : null, repite_unidad: a.repite ? a.repite.unidad : null });
}

// Lo que devuelve bajar_todo(), con la forma en que lo guarda este navegador
function deLaNube(datos) {
  const conId = (x) => Object.assign({ id: x.globoId + '|' + x.iniciadoEn }, x);
  const versiones = {}, diarios = {};
  for (const fila of datos.versiones) (versiones[fila.globo_id] = versiones[fila.globo_id] || []).push(deFila('versiones', fila));
  for (const [globoId, dia, altura] of datos.bitacora) (diarios[globoId] = diarios[globoId] || {})[dia] = altura;
  return {
    globos: datos.globos.map((fila) => Object.assign(deFila('globos', fila), { versiones: versiones[fila.id] || [] })),
    calculos: datos.calculos.map((fila) => Object.assign(deFila('calculos', fila), { diario: diarios[fila.globo_id] || {} })),
    acciones: datos.acciones.map((fila) => Object.assign(deFila('acciones', fila), { repite: fila.repite_cada ? { cada: fila.repite_cada, unidad: fila.repite_unidad } : null })),
    motivos: datos.motivos.map((fila) => conId(deFila('motivos', fila))),
    rescates: datos.rescates.map((fila) => conId(deFila('rescates', fila))),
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
   "vinculo" = { cuenta, correo, dispositivo, porSubir, turno, reemplazar }
     porSubir:   { 'acciones/a1': 7, … } qué cambió y en qué turno. Solo dice QUÉ:
                 el valor se lee de la copia local al momento de subir.
     reemplazar: true mientras falte la primera subida completa. */
const AlmacenSincronizado = {
  usuario: null,         // quién tiene la sesión abierta ahora: { id, correo }
  problema: null,        // el último error al hablar con la nube
  subiendo: null,
  esperaSubida: 2000,
  _reloj: null,

  vinculo() { return AlmacenLocal._leer('nube', {}); },
  vinculado() { return !!this.vinculo().cuenta; },
  // La sesión es de otra cuenta, o este navegador nunca eligió: hay que preguntar.
  porElegir() { return !!this.usuario && this.vinculo().cuenta !== this.usuario.id; },
  pendientes() { return Object.keys(this.vinculo().porSubir || {}).length; },

  vincular(usuario, reemplazar) {
    const antes = this.vinculo();
    AlmacenLocal._escribir('nube', {
      cuenta: usuario.id, correo: usuario.correo, dispositivo: antes.dispositivo || nuevoId('d'),
      porSubir: reemplazar ? { todo: 0 } : {}, turno: 1, reemplazar: !!reemplazar,
    });
  },
  desvincular() {
    clearTimeout(this._reloj);
    AlmacenLocal._escribir('nube', { dispositivo: this.vinculo().dispositivo });
  },

  /* Al abrir. Devuelve true si se bajaron datos (y entonces hay que rebobinar). */
  async preparar() {
    await AlmacenLocal.preparar();
    if (!nube.disponible()) return false;
    try {
      this.usuario = await conLimite(nube.usuario(), 6000);
      if (!this.usuario || this.porElegir()) return false;
      if (!(await this.subir(8000))) return false;       // lo de aquí primero; si no se pudo, no se baja
      const datos = deLaNube(await nube.bajar(8000));
      await this.reemplazarLocal(datos);
      return true;
    } catch (error) {
      this.anotarProblema(error);
      return false;                                      // sin red: se sigue con la copia local
    }
  },
  async reemplazarLocal(datos) {
    const dispositivo = await AlmacenLocal.leerDispositivo();
    const ajustes = datos.ajustes || await AlmacenLocal.leerAjustes();
    await AlmacenLocal.reemplazarTodo(Object.assign({}, datos, { ajustes: ajustes, dispositivo: dispositivo }));
  },
  anotarProblema(error) {
    this.problema = error;
    console.warn('No se pudo sincronizar:', error);
  },

  /* Subir lo pendiente. Devuelve true si no quedó nada por subir de lo que había. */
  subir(ms) {
    if (!this.subiendo) this.subiendo = this._subir(ms || 30000).finally(() => { this.subiendo = null; });
    return this.subiendo;
  },
  async _subir(ms) {
    clearTimeout(this._reloj);
    const { cuenta, dispositivo, porSubir, reemplazar } = this.vinculo();
    if (!cuenta || !Object.keys(porSubir).length) return true;
    try {
      this.usuario = await conLimite(nube.usuario(), ms);
      if (!this.usuario) throw new Error('La sesión caducó.');
      if (this.usuario.id !== cuenta) throw new Error('La sesión abierta es de otra cuenta.');
      await nube.subir(armarCambios(reemplazar ? todasLasClaves() : Object.keys(porSubir)), dispositivo, !!reemplazar, ms);
    } catch (error) {
      this.anotarProblema(error);
      return false;
    }
    // Lo que cambió mientras se subía tiene otro turno: se queda para la próxima.
    const ahoraVa = this.vinculo();
    if (ahoraVa.cuenta !== cuenta) return false;
    for (const clave in porSubir) if (ahoraVa.porSubir[clave] === porSubir[clave]) delete ahoraVa.porSubir[clave];
    ahoraVa.reemplazar = false;
    AlmacenLocal._escribir('nube', ahoraVa);
    this.problema = null;
    if (Object.keys(ahoraVa.porSubir).length) this.programar();
    return true;
  },
  programar() {
    clearTimeout(this._reloj);
    this._reloj = setTimeout(() => this.subir(), this.esperaSubida);
  },
  anotar(claves) {
    if (!claves.length || !this.vinculado()) return;
    const v = this.vinculo();
    v.turno++;
    for (const clave of claves) v.porSubir[clave] = v.turno;
    AlmacenLocal._escribir('nube', v);
    this.programar();
  },

  /* Escribir: se compara con lo que ya había para subir solo lo que cambió de verdad.
     Se anota ANTES de guardar: si la app se cierra en medio, sobra una subida, no falta. */
  _guardar(tabla, metodo, elemento) {
    if (this.vinculado() && !mismoContenido(elemento, AlmacenLocal._leer(tabla, []).find((x) => x.id === elemento.id))) this.anotar([tabla + '/' + elemento.id]);
    return AlmacenLocal[metodo](elemento);
  },
  guardarGlobo(hechos) { return this._guardar('globos', 'guardarGlobo', hechos); },
  guardarAccion(accion) { return this._guardar('acciones', 'guardarAccion', accion); },
  guardarMotivo(motivo) { return this._guardar('motivos', 'guardarMotivo', motivo); },
  guardarRescate(registro) { return this._guardar('rescates', 'guardarRescate', registro); },
  guardarCalculo(calculo) {
    if (this.vinculado()) {
      const antes = AlmacenLocal._leer('calculos', []).find((x) => x.id === calculo.id) || {}, claves = [];
      if (!mismoContenido(aFila('calculos', antes), aFila('calculos', calculo))) claves.push('calculos/' + calculo.id);
      const viejo = antes.diario || {}, nuevo = calculo.diario || {};
      for (const dia of Object.keys(Object.assign({}, viejo, nuevo))) if (viejo[dia] !== nuevo[dia]) claves.push('bitacora/' + calculo.id + '|' + dia);
      this.anotar(claves);
    }
    return AlmacenLocal.guardarCalculo(calculo);
  },
  eliminarAccion(id) { this.anotar(['acciones/' + id]); return AlmacenLocal.eliminarAccion(id); },
  eliminarMotivo(id) { this.anotar(['motivos/' + id]); return AlmacenLocal.eliminarMotivo(id); },
  eliminarRescate(id) { this.anotar(['rescates/' + id]); return AlmacenLocal.eliminarRescate(id); },
  async guardarAjustes(ajustes) {
    if (!mismoContenido(ajustes, await AlmacenLocal.leerAjustes())) this.anotar(['ajustes/']);
    return AlmacenLocal.guardarAjustes(ajustes);
  },
};
// Lo demás es de este navegador y no pasa por la nube. (Importar una copia y borrar
// todo solo se pueden hacer sin sesión: ver 15b-cuenta.js.)
for (const metodo of ['leerGlobos', 'leerCalculos', 'leerAcciones', 'leerMotivos', 'leerRescates', 'leerAjustes', 'leerDispositivo', 'guardarDispositivo', 'reemplazarTodo', 'borrarTodo']) {
  AlmacenSincronizado[metodo] = (valor) => AlmacenLocal[metodo](valor);
}

/* --- El paquete que se sube ---
   Una clave cuyo elemento ya no está en la copia local es algo que se quitó. */
function armarCambios(claves) {
  const listas = {}, buscar = (tabla, id) => {
    if (!listas[tabla]) listas[tabla] = new Map(AlmacenLocal._leer(tabla, []).map((x) => [x.id, x]));
    return listas[tabla].get(id);
  };
  const cambios = {
    globos: [], versiones: [], acciones: [], motivos: [], calculos: [], rescates: [], bitacora: [], ajustes: null,
    quitados: { acciones: [], motivos: [], rescates: [], bitacora: [] },
  };
  for (const clave of claves) {
    const corte = clave.indexOf('/'), tabla = clave.slice(0, corte), id = clave.slice(corte + 1);
    if (tabla === 'ajustes') {
      const ajustes = AlmacenLocal._leer('ajustes', null);
      if (ajustes) cambios.ajustes = aFila('ajustes', ajustes);
    } else if (tabla === 'bitacora') {
      const [globoId, dia] = id.split('|'), calculo = buscar('calculos', globoId), altura = calculo && calculo.diario ? calculo.diario[dia] : undefined;
      if (altura === undefined) cambios.quitados.bitacora.push({ globo_id: globoId, dia: dia });
      else cambios.bitacora.push({ globo_id: globoId, dia: dia, altura: altura });
    } else {
      const elemento = buscar(tabla, id);
      if (!elemento) {
        if (tabla === 'acciones') cambios.quitados.acciones.push({ id: id });
        else if (cambios.quitados[tabla]) cambios.quitados[tabla].push({ globo_id: id.split('|')[0], iniciado_dia: id.split('|')[1] });
      } else if (tabla === 'acciones') cambios.acciones.push(filaDeAccion(elemento));
      else {
        cambios[tabla].push(aFila(tabla, elemento));
        if (tabla === 'globos') for (const version of elemento.versiones) cambios.versiones.push(Object.assign(aFila('versiones', version), { globo_id: id }));
      }
    }
  }
  return cambios;
}
function todasLasClaves() {
  const claves = ['ajustes/'];
  for (const tabla of ['globos', 'acciones', 'motivos', 'rescates', 'calculos']) for (const x of AlmacenLocal._leer(tabla, [])) claves.push(tabla + '/' + x.id);
  for (const calculo of AlmacenLocal._leer('calculos', [])) for (const dia in calculo.diario || {}) claves.push('bitacora/' + calculo.id + '|' + dia);
  return claves;
}

// El almacén que usa toda la app. Para pasar a otra implementación se cambia esta línea.
const almacen = conCola(AlmacenSincronizado);
