/* GLOBOS — js/02-almacenamiento.js   (el orden de carga está en index.html)
   La ÚNICA parte que toca localStorage. */
'use strict';

/* ---------------------------------------------------------------------------
   2. ALMACENAMIENTO
   La app NUNCA toca localStorage fuera de aquí. Todo pasa por "almacen", que
   tiene dos capas:
     - la cola (conCola): recibe los cambios, los escribe uno por uno y en
       orden, y se salta los que no cambiaron nada;
     - el destino: dónde quedan. Es AlmacenSincronizado (02c-sincronizacion.js):
       guarda en AlmacenLocal (este navegador) y, si iniciaste sesión, además
       sube los cambios a la nube.
       AlmacenGoogleTasks está declarada pero sin construir (para después).

   HECHOS Y CÁLCULO
     Lo que decides tú (nombre, peso, tareas, motivos…) son los HECHOS. Lo que
     sale de la mecánica (altura, rescate, bitácora) es CÁLCULO: se guarda para
     no repetirlo, pero se puede rehacer desde los hechos (ver "Rebobinar" en
     04-mecanica.js). Por eso cada globo se guarda en dos partes.

   CUENTA Y DISPOSITIVO
     "ajustes" es de tu cuenta: fórmulas, zona horaria. "dispositivo" es solo de
     este aparato: sonido, reloj de pruebas, último día visto.
   --------------------------------------------------------------------------- */
const CAMPOS_CALCULADOS = ['altura', 'alturaAmanecer', 'rescate', 'rescateAmanecer', 'ultimoRecalculo', 'graciaDesde', 'participaba', 'diario'];
const CAMPOS_DEL_DISPOSITIVO = ['sonido', 'desfaseDias', 'ultimoDiaVisto'];

// Parte un objeto en dos: los campos de la lista y los demás.
function separarCampos(objeto, campos) {
  const elegidos = {}, resto = {};
  for (const campo in objeto) (campos.includes(campo) ? elegidos : resto)[campo] = objeto[campo];
  return { elegidos: elegidos, resto: resto };
}
function hechosDe(globo) { return separarCampos(globo, CAMPOS_CALCULADOS).resto; }
function calculoDe(globo) { return Object.assign({ id: globo.id }, separarCampos(globo, CAMPOS_CALCULADOS).elegidos); }

// Del formato 1 (todo junto) al 2 (hechos y cálculo, cuenta y dispositivo).
// Sirve para lo guardado en el navegador y para las copias viejas.
function convertirVersion1(datos) {
  const globos = datos.globos || [], rescates = datos.rescates || [], motivos = {};
  const anotarMotivo = (globoId, iniciadoEn, motivo) => {
    if (motivo) motivos[globoId + '|' + iniciadoEn] = { id: globoId + '|' + iniciadoEn, globoId: globoId, iniciadoEn: iniciadoEn, motivo: motivo, respondidoEn: null };
  };
  for (const r of rescates) anotarMotivo(r.globoId, r.iniciadoEn, r.motivo);
  for (const g of globos) if (g.rescate) anotarMotivo(g.id, g.rescate.iniciadoEn, g.rescate.motivo);
  // Hasta aquí el día de una tarea era el del aparato: queda escrito para que no cambie.
  const diaLocal = (iso) => { const f = new Date(iso); return f.getFullYear() + '-' + dosCifras(f.getMonth() + 1) + '-' + dosCifras(f.getDate()); };
  const ajustes = separarCampos(datos.ajustes || {}, CAMPOS_DEL_DISPOSITIVO);
  return {
    globos: globos.map(hechosDe), calculos: globos.map(calculoDe),
    acciones: (datos.acciones || []).map((a) => Object.assign({}, a, { diaLocal: a.completadaEn ? diaLocal(a.completadaEn) : null })),
    motivos: Object.keys(motivos).map((id) => motivos[id]), rescates: rescates,
    ajustes: ajustes.resto, dispositivo: ajustes.elegidos,
  };
}

const AlmacenLocal = {
  prefijo: 'globos.v2.',
  prefijoViejo: 'globos.v1.',
  memoria: {},   // respaldo por si el navegador no deja usar localStorage

  _leer(nombre, porDefecto) {
    try {
      const texto = localStorage.getItem(this.prefijo + nombre);
      return texto ? JSON.parse(texto) : (nombre in this.memoria ? this.memoria[nombre] : porDefecto);
    } catch (error) {
      return nombre in this.memoria ? this.memoria[nombre] : porDefecto;
    }
  },
  _escribir(nombre, valor) {
    this.memoria[nombre] = valor;
    try { localStorage.setItem(this.prefijo + nombre, JSON.stringify(valor)); }
    catch (error) { console.warn('No se pudo guardar en el navegador:', error); }
  },
  _guardarEnLista(nombre, elemento) {
    const lista = this._leer(nombre, []);
    const i = lista.findIndex((x) => x.id === elemento.id);
    if (i >= 0) lista[i] = elemento; else lista.push(elemento);
    this._escribir(nombre, lista);
  },
  _quitarDeLista(nombre, id) {
    this._escribir(nombre, this._leer(nombre, []).filter((x) => x.id !== id));
  },

  // Una sola vez: pasa lo guardado con el formato 1. Lo viejo no se toca, queda de respaldo.
  async preparar() {
    if (this._leer('globos', null)) return;
    const viejos = {};
    try {
      for (const nombre of ['globos', 'acciones', 'rescates', 'ajustes']) {
        const texto = localStorage.getItem(this.prefijoViejo + nombre);
        if (texto) viejos[nombre] = JSON.parse(texto);
      }
    } catch (error) { console.warn('No se pudo leer lo guardado antes:', error); return; }
    if (Object.keys(viejos).length) await this.reemplazarTodo(convertirVersion1(viejos));
  },

  async leerGlobos() { return this._leer('globos', []); },               // solo los hechos
  async guardarGlobo(hechos) { this._guardarEnLista('globos', hechos); },
  async eliminarGlobo(id) {      // con todo lo suyo: bitácora, tareas, motivos y rescates
    for (const nombre of ['globos', 'calculos']) this._quitarDeLista(nombre, id);
    for (const nombre of ['acciones', 'motivos', 'rescates']) this._escribir(nombre, this._leer(nombre, []).filter((x) => x.globoId !== id));
  },
  async leerCalculos() { return this._leer('calculos', []); },
  async guardarCalculo(calculo) { this._guardarEnLista('calculos', calculo); },
  async leerAcciones() { return this._leer('acciones', []); },
  async guardarAccion(accion) { this._guardarEnLista('acciones', accion); },
  async eliminarAccion(id) { this._quitarDeLista('acciones', id); },
  async leerMotivos() { return this._leer('motivos', []); },
  async guardarMotivo(motivo) { this._guardarEnLista('motivos', motivo); },
  async eliminarMotivo(id) { this._quitarDeLista('motivos', id); },
  async leerRescates() { return this._leer('rescates', []); },
  async guardarRescate(registro) { this._guardarEnLista('rescates', registro); },
  async eliminarRescate(id) { this._quitarDeLista('rescates', id); },
  async leerAjustes() { return this._leer('ajustes', {}); },
  async guardarAjustes(ajustes) { this._escribir('ajustes', ajustes); },
  async leerDispositivo() { return this._leer('dispositivo', {}); },
  async guardarDispositivo(dispositivo) { this._escribir('dispositivo', dispositivo); },
  // Todo lo guardado, de una sola vez y sin esperas
  leerTodo() {
    const datos = {};
    for (const nombre of ['globos', 'calculos', 'acciones', 'motivos', 'rescates']) datos[nombre] = this._leer(nombre, []);
    for (const nombre of ['ajustes', 'dispositivo']) datos[nombre] = this._leer(nombre, {});
    return datos;
  },
  async reemplazarTodo(datos) {
    for (const nombre of ['calculos', 'acciones', 'motivos', 'rescates']) this._escribir(nombre, datos[nombre] || []);
    for (const nombre of ['ajustes', 'dispositivo']) this._escribir(nombre, datos[nombre] || {});
    this._escribir('globos', datos.globos);   // de último: si algo se corta antes, preparar() vuelve a intentarlo
  },
  async borrarTodo() {
    this.memoria = {};
    for (const nombre of ['globos', 'calculos', 'acciones', 'motivos', 'rescates', 'ajustes', 'dispositivo', 'nube']) {
      for (const prefijo of [this.prefijo, this.prefijoViejo]) {
        try { localStorage.removeItem(prefijo + nombre); } catch (error) { /* nada */ }
      }
    }
  },
};

/* LA COLA. La app llama a guardar… y sigue; los cambios esperan aquí su turno.
     - Se escriben de a uno y en orden: el siguiente espera a que termine el anterior.
     - Si algo cambia dos veces antes de escribirse, solo se escribe lo último.
     - Si no cambió nada desde la última vez, no se escribe.
     - Si una escritura falla, el cambio NO se pierde: se queda de primero y se
       vuelve a intentar con el próximo cambio o con terminar().
     - Si lo guardado cambia por fuera (la nube, otra pestaña), entra por recibir().
   terminar() espera a que no quede nada pendiente. Devuelve false si algo falló. */
function conCola(destino) {
  const pendientes = new Map();   // clave → { metodo, texto }
  const escrito = new Map();      // clave → último texto escrito
  let trabajo = null;

  async function vaciar() {
    await null;                   // deja que se junten los cambios que vienen seguidos
    while (pendientes.size) {
      const [clave, cambio] = pendientes.entries().next().value;
      pendientes.delete(clave);
      escrito.set(clave, cambio.texto);
      try {
        await destino[cambio.metodo](JSON.parse(cambio.texto));
      } catch (error) {
        escrito.delete(clave);
        const resto = Array.from(pendientes);
        pendientes.clear();
        for (const [c, x] of [[clave, cambio]].concat(resto)) pendientes.set(c, x);   // si ya había uno más nuevo, gana ese
        console.warn('No se pudo guardar (' + cambio.metodo + '). Queda pendiente:', error);
        trabajo = null;
        return false;
      }
    }
    trabajo = null;
    return true;
  }
  function terminar() {
    if (!trabajo) trabajo = vaciar();
    return trabajo;
  }
  function encolar(clave, metodo, valor) {
    const texto = JSON.stringify(valor === undefined ? null : valor);
    const espera = pendientes.get(clave);
    if (espera ? espera.metodo === metodo && espera.texto === texto : escrito.get(clave) === texto) return;
    pendientes.set(clave, { metodo: metodo, texto: texto });
    terminar();
  }
  // Lo que reemplaza todo deja sin sentido lo que estaba esperando.
  function encolarTotal(metodo, valor) {
    pendientes.clear(); escrito.clear();
    encolar('todo', metodo, valor);
    escrito.delete('todo');
    return terminar();
  }
  const leer = (metodo) => async () => { await terminar(); return destino[metodo](); };

  return {
    terminar: terminar,
    pendientes: () => pendientes.size,
    preparar: leer('preparar'),
    leerGlobos: leer('leerGlobos'), leerCalculos: leer('leerCalculos'), leerAcciones: leer('leerAcciones'),
    leerMotivos: leer('leerMotivos'), leerRescates: leer('leerRescates'),
    leerAjustes: leer('leerAjustes'), leerDispositivo: leer('leerDispositivo'),
    guardarGlobo(globo) {
      encolar('globo/' + globo.id, 'guardarGlobo', hechosDe(globo));
      encolar('calculo/' + globo.id, 'guardarCalculo', calculoDe(globo));
    },
    // Lo suyo que todavía esperaba turno se descarta: escribirlo después lo dejaría sin dueño.
    eliminarGlobo(id) {
      for (const [clave, cambio] of Array.from(pendientes)) {
        const valor = JSON.parse(cambio.texto);
        if (valor && (valor.id === id || valor.globoId === id)) pendientes.delete(clave);
      }
      encolar('globo/' + id, 'eliminarGlobo', id);
    },
    guardarAccion(accion) { encolar('accion/' + accion.id, 'guardarAccion', accion); },
    eliminarAccion(id) { encolar('accion/' + id, 'eliminarAccion', id); },
    guardarMotivo(motivo) { encolar('motivo/' + motivo.id, 'guardarMotivo', motivo); },
    eliminarMotivo(id) { encolar('motivo/' + id, 'eliminarMotivo', id); },
    guardarRescate(registro) { encolar('rescate/' + registro.id, 'guardarRescate', registro); },
    eliminarRescate(id) { encolar('rescate/' + id, 'eliminarRescate', id); },
    guardarAjustes(ajustes) { encolar('ajustes', 'guardarAjustes', ajustes); },
    guardarDispositivo(dispositivo) { encolar('dispositivo', 'guardarDispositivo', dispositivo); },
    reemplazarTodo(datos) { return encolarTotal('reemplazarTodo', datos); },
    borrarTodo() { return encolarTotal('borrarTodo'); },
    // Espera a que no quede nada por escribir y llama a "aplicar", que no puede tener
    // esperas: así ningún toque tuyo cae en la mitad y se pierde. false = no se pudo.
    async recibir(aplicar) {
      while (pendientes.size || trabajo) if (!(await terminar())) return false;
      escrito.clear();
      aplicar();
      return true;
    },
  };
}

/* PARA DESPUÉS. No está construida ni activa: solo deja la puerta abierta.
   OJO: se escribió cuando las tareas iban a vivir en Google Tasks. El plan del
   backend (docs/plan-backend.md, PB-11) lo cambió a un complemento: se rehace
   en la fase 5. */
const AlmacenGoogleTasks = {
  idCliente: '',   // identificador de cliente OAuth de Google Cloud (se pega aquí)

  // Pide permiso al usuario y guarda el acceso a su cuenta.
  async conectar() { throw new Error('Google Tasks todavía no está construido.'); },

  // Globos: NO van a Google. Se guardarían aparte (ver la pregunta P-001 del wiki).
  async leerGlobos() { throw new Error('Sin construir'); },
  async guardarGlobo(globo) { throw new Error('Sin construir'); },

  // Acciones: cada globo es una lista de Google Tasks, guardada por IDENTIFICADOR.
  // leerAcciones trae las tareas de todas las listas vinculadas, con la hora REAL
  // en que se completó cada una. guardarAccion crea o actualiza la tarea en Google.
  async leerAcciones() { throw new Error('Sin construir'); },
  async guardarAccion(accion) { throw new Error('Sin construir'); },
  async eliminarAccion(id) { throw new Error('Sin construir'); },

  // Rescates y ajustes: solo la app. Google no sabe nada de palomas.
  async leerRescates() { throw new Error('Sin construir'); },
  async guardarRescate(registro) { throw new Error('Sin construir'); },
  async eliminarRescate(id) { throw new Error('Sin construir'); },
  async leerAjustes() { throw new Error('Sin construir'); },
  async guardarAjustes(ajustes) { throw new Error('Sin construir'); },
  async borrarTodo() { throw new Error('Sin construir'); },
};

// "almacen", el que usa la app, se arma en 02c-sincronizacion.js.
