/* GLOBOS — js/09-nino.js   (el orden de carga está en index.html)
   El niño y su retrato en el marcador. */
'use strict';

/* ---------------------------------------------------------------------------
   7d. EL NIÑO
   Moreno, de rasgos indígenas: pelo negro y liso con flequillo recto, ojos
   rasgados. Ropa ancha (oversize): buzo amarillo, pantalón azul y tenis
   rojos, y una mochila wayuu terciada. Está de frente, con los brazos arriba:
   con las manos sostiene las cuerdas de los globos.
   --------------------------------------------------------------------------- */
const NINO_ANCHO = 18, NINO_ALTO = 26;
// Dónde están las manos dentro del dibujo (columna, fila): de ahí salen las cuerdas
const NINO_MANOS = { izq: [2, 0], der: [15, 0] };
// S manos · F cara · f sombra de la piel · C mejillas · H pelo · h brillo del pelo
// T buzo · t sombra del buzo · K resorte (puños, cuello, borde) · W cordones
// M N tira de la mochila · 1 2 3 tejido de la mochila · P p pantalón · Z z tenis
const NINO = [
  '.SS............SS.',
  '.SS............SS.',
  'KKKK..........KKKK',
  'TTTt..HHHHHH..tTTT',
  'TTTt.HHHHHHHH.tTTT',
  'TTTtHHhhHHHHHHtTTT',
  '.TTtHHHHHHHHHHtTT.',
  '.TTtHFFFFFFFFHtTT.',
  '.TTtHFFFFFFFFHtTT.',
  '.TTTHFCFFFFCFHTTT.',
  '..TTHFFFFFFFFHTT..',
  '..TTHHFFFFFFHHTT..',
  '..TTTHHfFFfHHTTT..',
  '..TTTTKKffKKTTTT..',
  '..TTTTTWTTWTTTNT..',
  '..TTTTTWTTWTNMTT..',
  '..TTTTTTTMNMTTTT..',
  '.111TTNMNTTTTTTt..',
  '12321MTTTTTTTTTt..',
  '13231TttttttTTTt..',
  '12321TttttttTTTt..',
  '.111KKKKKKKKKKKK..',
  '...PPPPPPPPPPPP...',
  '...PPPPp..pPPPP...',
  '..ZZZZZZ..ZZZZZZ..',
  '..zzzzzz..zzzzzz..',
];
const COLORES_NINO = {
  S: '#A86A42', F: '#A86A42', f: '#7C4A2D', C: '#B8573F', H: '#16111F', h: '#3D3358',
  T: '#FFC531', t: '#D8951B', K: '#B4731A', W: '#F2F0FF',
  M: '#E8457A', N: '#FF9A3B', 1: '#E8457A', 2: '#3BD4C8', 3: '#FFD23B',
  P: '#2F55B8', p: '#213E8C', Z: '#E8323C', z: '#F2F0FF',
};

/* --- El niño y sus cuatro caras --- */
function dibujarNino(c, x, y, animo, t) {
  dibujarSprite(c, NINO, COLORES_NINO, x, y, false);
  const TINTA = '#07071A';
  const px = (i, j, w, h, color) => { c.fillStyle = color || TINTA; c.fillRect(x + i, y + j, w || 1, h || 1); };
  const parpadea = (t % 4.3) > 4.14;
  // ojos rasgados, de dos píxeles de ancho
  if (parpadea) { px(6, 8, 2, 1, COLORES_NINO.f); px(10, 8, 2, 1, COLORES_NINO.f); }
  else if (animo === 'preocupado') { px(6, 7, 2, 2); px(10, 7, 2, 2); px(7, 7, 1, 1, '#F2F0FF'); px(11, 7, 1, 1, '#F2F0FF'); }   // muy abiertos
  else { px(6, 8, 2, 1); px(10, 8, 2, 1); }
  // boca
  if (animo === 'contento') { px(7, 10); px(10, 10); px(8, 11, 2, 1); }      // sonrisa
  else if (animo === 'neutro') { px(8, 10, 2, 1); }                           // línea recta
  else if (animo === 'preocupado') { px(8, 11); px(9, 10); }                  // boca torcida
  else { px(8, 10, 2, 1); px(7, 11); px(10, 11); }                            // boca hacia abajo
  // detalles
  if (animo === 'preocupado') px(13, 7 + (Math.floor(t * 2) % 2), 1, 1, '#3BD4FF');   // gota de sudor
  if (animo === 'triste') px(6, 9 + (Math.floor(t * 1.5) % 2), 1, 1, '#3BD4FF');      // lágrima
}
// El retrato del marcador: solo la cabeza (columnas 4 a 13, filas 3 a 12 del dibujo)
function pintarRetrato() {
  const lz = $('retrato'), c = lz.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#171748'; c.fillRect(0, 0, lz.width, lz.height);
  c.setTransform(1, 0, 0, 1, -4, -3);
  dibujarNino(c, 0, 0, escena.animo, 0.5);
  c.setTransform(1, 0, 0, 1, 0, 0);
  lz.setAttribute('aria-label', 'Ánimo del niño: ' + escena.animo);
}
