/* GLOBOS — js/02-almacenamiento.js   (el orden de carga está en index.html)
   La ÚNICA parte que toca localStorage. */
'use strict';

/* ---------------------------------------------------------------------------
   2. ALMACENAMIENTO
   La app NUNCA toca localStorage fuera de aquí. Todo pasa por "almacen".
   Hay dos implementaciones con las mismas funciones:
     - AlmacenLocal        guarda en este navegador. Es la que está activa.
     - AlmacenGoogleTasks  declarada pero sin construir (para después).

   CONEXIÓN FUTURA CON GOOGLE TASKS (todavía NO construida)
     Para conectar Google Tasks basta con completar "AlmacenGoogleTasks"
     y cambiar una línea (al final de este archivo). Funciones que esa
     implementación tiene que cubrir:
         leerGlobos, guardarGlobo
         leerAcciones, guardarAccion, eliminarAccion
         leerRescates, guardarRescate, eliminarRescate
         leerAjustes, guardarAjustes, borrarTodo
     Qué dato va a dónde:
         A Google Tasks  → las tareas: título, nota, fecha y si está completada.
                           Cada globo corresponde a una lista, por IDENTIFICADOR.
         Solo en la app  → globos, alturas, materiales, periodicidades,
                           jerarquía, rescates, motivos, la bitácora de cada
                           día (globo.diario) y cada cuánto se repite una
                           tarea (accion.repite, accion.serie).
     Google no sabe nada de palomas: esa es la frontera.
   --------------------------------------------------------------------------- */
const AlmacenLocal = {
  prefijo: 'globos.v1.',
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

  async leerGlobos() { return this._leer('globos', []); },
  async guardarGlobo(globo) { this._guardarEnLista('globos', globo); },
  async leerAcciones() { return this._leer('acciones', []); },
  async guardarAccion(accion) { this._guardarEnLista('acciones', accion); },
  async eliminarAccion(id) { this._quitarDeLista('acciones', id); },
  async leerRescates() { return this._leer('rescates', []); },
  async guardarRescate(registro) { this._guardarEnLista('rescates', registro); },
  async eliminarRescate(id) { this._quitarDeLista('rescates', id); },
  async leerAjustes() { return this._leer('ajustes', {}); },
  async guardarAjustes(ajustes) { this._escribir('ajustes', ajustes); },
  async borrarTodo() {
    this.memoria = {};
    for (const nombre of ['globos', 'acciones', 'rescates', 'ajustes']) {
      try { localStorage.removeItem(this.prefijo + nombre); } catch (error) { /* nada */ }
    }
  },
};

/* PARA DESPUÉS. No está construida ni activa: solo deja la puerta abierta.
   Cuando se implemente, las TAREAS vivirán en Google Tasks (en los dos
   sentidos) y todo lo demás seguirá guardándose en la app. */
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

// ← La única línea que hay que cambiar para pasar de una implementación a otra.
const almacen = AlmacenLocal;
