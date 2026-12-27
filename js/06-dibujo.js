/* GLOBOS — js/06-dibujo.js   (el orden de carga está en index.html)
   Herramientas para dibujar en píxeles: colores, azar, sprites, letras, líneas. */
'use strict';

/* ---------------------------------------------------------------------------
   7a. HERRAMIENTAS DE DIBUJO
   --------------------------------------------------------------------------- */

// Letras de 3×5 píxeles (cada letra son 15 casillas, de izquierda a derecha y de arriba abajo)
const LETRAS = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '111101101101111',
  P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001',
  5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
  '+': '000010111010000', '-': '000000111000000', '!': '010010010000010', '?': '110001010000010', '.': '000000000000010',
};

/* --- Colores --- */
function aRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mezclaRgb(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function aCss(rgb) { return 'rgb(' + Math.round(rgb[0]) + ',' + Math.round(rgb[1]) + ',' + Math.round(rgb[2]) + ')'; }
function aHex(rgb) { return '#' + rgb.map((v) => Math.round(limitar(v, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase(); }
// Más claro (cuanto de 0 a 1) o más oscuro (de 0 a -1)
function aclarar(hex, cuanto) { return cuanto ? aHex(mezclaRgb(aRgb(hex), cuanto > 0 ? [255, 255, 255] : [7, 7, 26], Math.abs(cuanto))) : hex; }
// Qué tan claro se ve un color, de 0 (negro) a 1 (blanco)
function claridad(rgb) { return (rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11) / 255; }
// El mismo color, aclarado lo necesario para leerse sobre los paneles oscuros
function colorLegible(hex) {
  let color = hex;
  for (let k = 1; k <= 9 && claridad(aRgb(color)) < 0.42; k++) color = aclarar(hex, k / 10);
  return color;
}

/* --- Azar repetible (para que las estrellas no cambien de sitio) --- */
function azarConSemilla(semilla) {
  let a = semilla >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function faseDe(id) { let s = 0; for (let i = 0; i < id.length; i++) s = (s * 31 + id.charCodeAt(i)) % 6283; return s / 1000; }
// Un número entero fijo para cada texto: sirve para que cada globo tenga siempre la misma paloma
function numeroDe(texto) { let s = 7; for (let i = 0; i < texto.length; i++) s = (s * 31 + texto.charCodeAt(i)) >>> 0; return s; }

/* --- Dibujo básico --- */
function lienzoNuevo(ancho, alto) {
  const lz = document.createElement('canvas');
  lz.width = ancho; lz.height = alto;
  return lz;
}
// Un círculo relleno, píxel a píxel (sin suavizado)
function dibujarDisco(c, cx, cy, r) {
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r + r * 0.8 - dy * dy));
    if (w >= 0) c.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2 + 1, 1);
  }
}
function dibujarSprite(c, filas, colores, x, y, espejo) {
  for (let j = 0; j < filas.length; j++) {
    const fila = filas[j];
    for (let i = 0; i < fila.length; i++) {
      const color = colores[fila[i]];
      if (!color) continue;
      c.fillStyle = color;
      c.fillRect(x + (espejo ? fila.length - 1 - i : i), y + j, 1, 1);
    }
  }
}
function limpiarParaLetras(texto) {
  return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9+\-!?. ]/g, ' ');
}
function anchoTexto(texto) { return texto.length * 4 - 1; }
function dibujarTexto(c, texto, x, y, color) {
  c.fillStyle = color;
  for (let i = 0; i < texto.length; i++) {
    const mapa = LETRAS[texto[i]];
    if (!mapa) continue;
    for (let p = 0; p < 15; p++) if (mapa[p] === '1') c.fillRect(x + i * 4 + (p % 3), y + Math.floor(p / 3), 1, 1);
  }
}
function dibujarLinea(c, x0, y0, x1, y1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let error = dx - dy;
  for (let guarda = 0; guarda < 2000; guarda++) {
    c.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * error;
    if (e2 > -dy) { error -= dy; x0 += sx; }
    if (e2 < dx) { error += dx; y0 += sy; }
  }
}
// Hasta tres letras para reconocer un globo: "Familia" → FAM, "Salud mental" → SM
function siglas(nombre) {
  const palabras = limpiarParaLetras(nombre).replace(/[^A-Z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return '';
  if (palabras.length === 1) return palabras[0].slice(0, 3);
  return palabras.slice(0, 3).map((p) => p[0]).join('');
}
