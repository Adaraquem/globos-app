/* GLOBOS — js/01-configuracion.js   (el orden de carga está en index.html)
   Números de las fórmulas, paleta, textos y utilidades pequeñas. */
'use strict';

/* ---------------------------------------------------------------------------
   1. CONFIGURACIÓN
   Estos números son una PROPUESTA y se pueden calibrar desde el panel de
   pruebas sin tocar el código.
   --------------------------------------------------------------------------- */
const PARAMETROS_POR_DEFECTO = {
  lambdaCaucho: 0.25,   // cuánto sube por día un globo de caucho descuidado
  lambdaVidrio: 0.50,   // ídem para vidrio (sube el doble de rápido)
  dmaxCaucho: 4,        // techo de días para rescatar un globo de caucho
  dmaxVidrio: 5,        // techo de días para rescatar uno de vidrio
  rhoMin: -8,           // compensación en "Nada"
  rhoMax: 1,            // compensación en "Totalmente"
};

// Colores de los globos, asignados en rotación al crear
const PALETA_GLOBOS = ['#FF4D4D', '#FFD23B', '#4DE08A', '#5B8DFF', '#B57BFF', '#FF9A3B', '#3BD4FF', '#FF7AC8'];

// Un globo elevado no cambia de tono: se mezcla con el cielo, hasta un 70 %
const COLOR_CIELO_MEZCLA = '#2A2A66';   // bruma azul de la noche: se apaga, pero sigue reconocible arriba
const MEZCLA_MAXIMA = 0.7;

const MOTIVOS = {
  'olvido': 'Olvido',
  'falta-de-tiempo': 'Falta de tiempo',
  'evitacion': 'Lo estaba evitando',
  'dejo-de-importarme': 'Dejó de importarme',
};
const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const DIAS_SEMANA = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];   // la semana empieza el lunes

// Cada cuánto se repite una tarea. El valor es "unidad-cantidad"; "otro" deja escribirlo.
const UNIDADES_REPETICION = { dia: ['día', 'días'], semana: ['semana', 'semanas'], mes: ['mes', 'meses'] };
const OPCIONES_REPETICION = [
  ['', 'No se repite'],
  ['dia-1', 'Cada día'],
  ['dia-2', 'Cada 2 días'],
  ['dia-3', 'Cada 3 días'],
  ['semana-1', 'Cada semana'],
  ['semana-2', 'Cada 2 semanas'],
  ['mes-1', 'Cada mes'],
  ['otro', 'Otro…'],
];

/* Utilidades pequeñas */
const $ = (id) => document.getElementById(id);
const limitar = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));
const copiar = (objeto) => (objeto == null ? null : JSON.parse(JSON.stringify(objeto)));
const dosCifras = (n) => String(n).padStart(2, '0');
function nuevoId(prefijo) { return prefijo + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function escapar(texto) {
  return String(texto == null ? '' : texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
