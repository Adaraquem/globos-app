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

// La paleta amplia, para elegir a mano: cada fila es un tono, del más claro al más oscuro.
// Para agregar colores basta con sumar un código a una fila o una fila completa.
const PALETA_AMPLIA = [
  ['#FFD6D6', '#FFE3CC', '#FFF4C7', '#EDF9C4', '#CFF7DD', '#C9F5EF', '#CDEBFF', '#D5DEFF', '#E8DAFF', '#FFD9EE'],
  ['#FFA3A3', '#FFC590', '#FFE685', '#D7F07F', '#95EDB6', '#8AE8DD', '#93D6FF', '#A6BAFF', '#CFAEFF', '#FFA8D8'],
  ['#FF7070', '#FFAC5E', '#FFDA52', '#BFE548', '#5FE093', '#4AD8C9', '#57C1FF', '#7D9AFF', '#B585FF', '#FF7AC1'],
  ['#EB2F3B', '#F57C14', '#F2BE0C', '#94C41A', '#1FB55F', '#12AD9E', '#1694E0', '#3C62F0', '#8A45EB', '#E63A9A'],
  ['#B01E30', '#BD570A', '#B58A06', '#6A9210', '#138446', '#0B8075', '#0F6CA8', '#2843BD', '#642CB5', '#AD2473'],
  ['#751524', '#7D3A0A', '#775A08', '#45600D', '#0D572F', '#08554E', '#0B4770', '#1B2D80', '#431D7A', '#73184D'],
  ['#FFFFFF', '#DCDCE8', '#B4B4C8', '#8A8AA3', '#5E5E78', '#3A3A50', '#E8CDB0', '#C09468', '#8A5A3C', '#54341F'],
];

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
