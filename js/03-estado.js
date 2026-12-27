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
  motivos: [],    // por qué se fue un globo: lo que respondiste, por rescate
  ajustes: {      // de tu cuenta: valdrán en todos tus dispositivos
    parametros: Object.assign({}, PARAMETROS_POR_DEFECTO),
    historialParametros: [],         // qué valían y desde qué día (ver "Historia" en 04-mecanica.js)
    zonaHoraria: 'America/Bogota',   // dónde se cuentan los días, esté donde esté el aparato
    horaDeCorte: 0,                  // a qué hora termina un día (0 = medianoche; 4 = lo de la 1 a. m. cuenta como ayer)
  },
  dispositivo: {  // solo de este aparato
    desfaseDias: 0,           // días que el reloj de la app va adelantado (pruebas)
    sonido: true,
    ultimoDiaVisto: null,
  },
};
function guardarAjustes() { almacen.guardarAjustes(estado.ajustes); }
function guardarDispositivo() { almacen.guardarDispositivo(estado.dispositivo); }
function parametros() { return estado.ajustes.parametros; }

/* ---------------------------------------------------------------------------
   4. TIEMPO
   Los días se manejan como texto "AAAA-MM-DD". El reloj de la app es el real
   más un desfase, para poder simular el paso de los días. El día en que cae una
   hora depende de la zona horaria de la cuenta, no de la del aparato.
   --------------------------------------------------------------------------- */
function ahora() { return new Date(Date.now() + estado.dispositivo.desfaseDias * 86400000); }
const formatosDeFecha = {};   // crear uno es lento: se guarda uno por zona
function fechaISO(fecha) {
  const zona = estado.ajustes.zonaHoraria;
  if (!formatosDeFecha[zona]) formatosDeFecha[zona] = new Intl.DateTimeFormat('en-US', { timeZone: zona, calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: '2-digit', day: '2-digit' });
  const p = {};
  for (const parte of formatosDeFecha[zona].formatToParts(new Date(fecha.getTime() - estado.ajustes.horaDeCorte * 3600000))) p[parte.type] = parte.value;
  return p.year + '-' + p.month + '-' + p.day;
}
function hoy() { return fechaISO(ahora()); }
function numeroDeDia(iso) { const p = iso.split('-').map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000); }
function diaDesdeNumero(n) { const f = new Date(n * 86400000); return f.getUTCFullYear() + '-' + dosCifras(f.getUTCMonth() + 1) + '-' + dosCifras(f.getUTCDate()); }
function sumarDias(iso, n) { return diaDesdeNumero(numeroDeDia(iso) + n); }
function diasEntre(desde, hasta) { return numeroDeDia(hasta) - numeroDeDia(desde); }
function fechaCorta(iso) { const p = iso.split('-').map(Number); return p[2] + ' ' + MESES[p[1] - 1]; }

/* ---------------------------------------------------------------------------
   CARGAR Y COPIAR
   --------------------------------------------------------------------------- */
async function cargarEstado() {
  AlmacenSincronizado.alRecibir = null;        // hasta que haya algo en memoria, lo que llegue solo va al disco
  const llego = await almacen.preparar();      // true si llegaron datos de la nube
  const { sinDiario, sinCalculo } = ponerEnMemoria(AlmacenLocal.leerTodo());

  // Una sola vez: los días que vivieron antes de la bitácora se reconstruyen con sus tareas.
  for (const id of sinDiario) reconstruirDiario(buscarGlobo(id));
  // Una sola vez: los globos de antes de la fase 1 empiezan su historia donde van.
  if (!estado.ajustes.historialParametros.length) anotarParametros(DIA_CERO);
  for (const g of estado.globos) if (!g.base) empezarHistoria(g);
  if (llego || sinCalculo) rebobinarTodo();    // manda lo que sale de los hechos, no la altura que llegó
  for (const g of estado.globos) almacen.guardarGlobo(g);
  guardarAjustes();
  AlmacenSincronizado.alRecibir = recibirCambios;
}
// Cambia lo que hay en memoria por lo que está guardado. No guarda nada.
function ponerEnMemoria(datos) {
  Object.assign(estado.ajustes, datos.ajustes);
  estado.ajustes.parametros = Object.assign({}, PARAMETROS_POR_DEFECTO, estado.ajustes.parametros);
  Object.assign(estado.dispositivo, datos.dispositivo);
  estado.acciones = datos.acciones;
  estado.motivos = datos.motivos;
  estado.rescates = datos.rescates;
  const globos = datos.globos.map((hechos) => Object.assign({}, hechos, datos.calculos.find((c) => c.id === hechos.id)));
  const sinDiario = globos.filter((g) => !g.diario && !g.base).map((g) => g.id);         // de antes de la bitácora
  const sinCalculo = globos.some((g) => g.base && g.ultimoRecalculo === undefined);      // llegaron solo los hechos
  for (const g of globos) {
    if (!g.versiones || !g.versiones.length) continue;
    const ultima = g.versiones[g.versiones.length - 1];      // manda la historia: pudo cambiar en otro dispositivo
    g.participaba = ultima.participa; g.graciaDesde = ultima.graciaDesde;
  }
  estado.globos = globos.map(normalizarGlobo);
  return { sinDiario: sinDiario, sinCalculo: sinCalculo };
}
// Con la app abierta llegó algo de otro dispositivo, y ya está en el disco.
let alLlegarCambios = null;                    // lo que hay que repintar (lo pone 15b-cuenta.js)
function recibirCambios() {
  ponerEnMemoria(AlmacenLocal.leerTodo());
  rebobinarTodo();
  if (alLlegarCambios) alLlegarCambios();
}

const VERSION_COPIA = 2;
function datosDeCopia() {
  return {
    app: 'globos', version: VERSION_COPIA, exportado: new Date().toISOString(),
    globos: estado.globos.map(hechosDe), calculos: estado.globos.map(calculoDe), acciones: estado.acciones,
    motivos: estado.motivos, rescates: estado.rescates, ajustes: estado.ajustes, dispositivo: estado.dispositivo,
  };
}
// Revisa una copia y la deja en el formato de hoy. Las de la versión 1 se siguen leyendo.
function leerCopia(datos) {
  if (!datos || datos.app !== 'globos' || !Array.isArray(datos.globos)) throw new Error('Ese archivo no es una copia de GLOBOS.');
  if ((datos.version || 1) > VERSION_COPIA) throw new Error('Esa copia es de una versión más nueva de GLOBOS.');
  return (datos.version || 1) === 1 ? convertirVersion1(datos) : datos;
}
