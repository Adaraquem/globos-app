/* GLOBOS — js/03-estado.js   (el orden de carga está en index.html)
   Los datos en memoria y el reloj de la app. */
'use strict';

/* ---------------------------------------------------------------------------
   3. ESTADO EN MEMORIA
   --------------------------------------------------------------------------- */
const estado = {
  globos: [],     // todos, activos y soltados, en orden de creación
  acciones: [],   // las tareas, pendientes y completadas
  rescates: [],   // historial de rescates terminados o interrumpidos
  ajustes: {
    desfaseDias: 0,           // días que el reloj de la app va adelantado (pruebas)
    sonido: true,
    ultimoDiaVisto: null,
    parametros: Object.assign({}, PARAMETROS_POR_DEFECTO),
  },
};
function guardarAjustes() { almacen.guardarAjustes(estado.ajustes); }
function parametros() { return estado.ajustes.parametros; }

/* ---------------------------------------------------------------------------
   4. TIEMPO
   Los días se manejan como texto "AAAA-MM-DD". El reloj de la app es el real
   más un desfase, para poder simular el paso de los días.
   --------------------------------------------------------------------------- */
function ahora() { return new Date(Date.now() + estado.ajustes.desfaseDias * 86400000); }
function fechaISO(fecha) { return fecha.getFullYear() + '-' + dosCifras(fecha.getMonth() + 1) + '-' + dosCifras(fecha.getDate()); }
function hoy() { return fechaISO(ahora()); }
function numeroDeDia(iso) { const p = iso.split('-').map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000); }
function diaDesdeNumero(n) { const f = new Date(n * 86400000); return f.getUTCFullYear() + '-' + dosCifras(f.getUTCMonth() + 1) + '-' + dosCifras(f.getUTCDate()); }
function sumarDias(iso, n) { return diaDesdeNumero(numeroDeDia(iso) + n); }
function diasEntre(desde, hasta) { return numeroDeDia(hasta) - numeroDeDia(desde); }
function fechaCorta(iso) { const p = iso.split('-').map(Number); return p[2] + ' ' + MESES[p[1] - 1]; }
