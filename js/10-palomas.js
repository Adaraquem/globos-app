/* GLOBOS — js/10-palomas.js   (el orden de carga está en index.html)
   Las palomas del rescate: palomas nativas de Colombia, con gorro. */
'use strict';

/* ---------------------------------------------------------------------------
   7e. PALOMAS
   Tres palomas de Colombia, cada una con sus colores:
     - torcaza (Zenaida auriculata): parda, con manchas negras en las alas.
     - collareja (Patagioenas fasciata): gris azulada, collar blanco, pico amarillo.
     - tortolita (Columbina talpacoti): rojiza, de cabeza gris.
   Y dos gorros: uno rasta (rojo, amarillo y verde, con rastas que cuelgan)
   y uno tejido con una hoja de marihuana.
   Cada globo tiene siempre la misma paloma con el mismo gorro (sale de su id).
   La paloma mira a la derecha y se dibuja con los PIES en el punto (x, y):
   con los pies agarra la cuerda del globo.
   --------------------------------------------------------------------------- */
const PALOMA_ANCHO = 13;
const PALOMA_PIES = [7, 12];   // columna y fila de los pies dentro del dibujo

// El cuerpo, en dos cuadros: alas arriba y alas abajo. Las filas de arriba quedan libres para el gorro.
// C cola · B cuerpo · A ala · a borde o manchas del ala · H cabeza · E ojo · O pico · N cuello · R pecho · P patas
const PALOMA_CUERPO = [
  [
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '..aa.........',
    '..aAA........',
    '...aAA...HHH.',
    '....aAA.HHEHO',
    'CCBBBBABNHHH.',
    '.CCBBBBBRRR..',
    '...BBBBBRR...',
    '......P.P....',
    '.............',
  ],
  [
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.........HHH.',
    '........HHEHO',
    'CCBBBBBBNHHH.',
    '.CCBBAAARRR..',
    '...BAAaBRR...',
    '...aAaP.P....',
    '....a........',
  ],
];
const ESPECIES_PALOMA = {
  torcaza:   { C: '#6A5A52', B: '#A08C7E', A: '#8A776A', a: '#2A2230', H: '#8C8EA6', E: '#07071A', O: '#2A2230', N: '#C08EB4', R: '#CFA394', P: '#E07A8A' },
  collareja: { C: '#4B5175', B: '#7C83A6', A: '#666C93', a: '#4B5175', H: '#9B85AE', E: '#07071A', O: '#FFD23B', N: '#F2F0FF', R: '#A58BAA', P: '#FFD23B' },
  tortolita: { C: '#7A4630', B: '#BA6A3E', A: '#A45A36', a: '#2A2230', H: '#ABABC6', E: '#07071A', O: '#5A4A50', N: '#C97A4E', R: '#D99064', P: '#E07A8A' },
};
// Los gorros se pintan encima del cuerpo ('.' = no tapa nada)
const GORROS = {
  // r rojo · y amarillo · g verde · k banda negra · d rastas
  rasta: {
    filas: [
      '.............',
      '.............',
      '.............',
      '......rrrr...',
      '....rrrrrrr..',
      '...yyyyyyyyy.',
      '...ggggggggg.',
      '.......kkkkk.',
      '.......dd....',
      '......d.d....',
      '......d......',
    ],
    colores: { r: '#E2363F', y: '#FFD23B', g: '#2FB15A', k: '#16111F', d: '#8A5E38' },
  },
  // x tejido · v hoja de marihuana (cinco hojitas en abanico y el tallo) · u doblez
  hoja: {
    filas: [
      '.............',
      '.............',
      '.......xvx...',
      '.....vxxvxxv.',
      '....xxvxvxvxx',
      '....xxxvvvxxx',
      '....xvvxvxvvx',
      '.....uuuuuuu.',
    ],
    colores: { x: '#E9E6F5', v: '#1FA34A', u: '#A9A3C6' },
  },
};

const cachePalomas = new Map();
function spritePaloma(especie, gorro, cuadro) {
  const clave = especie + '|' + gorro + '|' + cuadro;
  if (cachePalomas.has(clave)) return cachePalomas.get(clave);
  const encima = GORROS[gorro].filas;
  const filas = PALOMA_CUERPO[cuadro].map((fila, j) => fila.split('').map((letra, i) => {
    const tapa = encima[j] ? encima[j][i] : '.';
    return tapa && tapa !== '.' ? tapa : letra;
  }).join(''));
  const sp = { filas: filas, colores: Object.assign({}, ESPECIES_PALOMA[especie], GORROS[gorro].colores) };
  cachePalomas.set(clave, sp);
  return sp;
}
// Qué paloma y qué gorro le tocan a un globo (siempre los mismos)
function palomaDe(semilla) {
  const n = numeroDe(String(semilla));
  const especies = Object.keys(ESPECIES_PALOMA), gorros = Object.keys(GORROS);
  return { especie: especies[n % especies.length], gorro: gorros[Math.floor(n / 7) % gorros.length] };
}
// cuadro: 0 alas arriba, 1 alas abajo · espejo: mira a la izquierda
function dibujarPaloma(c, x, y, cuadro, espejo, semilla) {
  const p = palomaDe(semilla);
  const sp = spritePaloma(p.especie, p.gorro, cuadro);
  const columna = espejo ? PALOMA_ANCHO - 1 - PALOMA_PIES[0] : PALOMA_PIES[0];
  dibujarSprite(c, sp.filas, sp.colores, Math.round(x) - columna, Math.round(y) - PALOMA_PIES[1], espejo);
}
