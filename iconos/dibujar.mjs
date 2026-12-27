/* GLOBOS — iconos/dibujar.mjs
   Dibuja los íconos de la app instalada. Como el resto de los dibujos, está escrito como
   texto: cada letra es un píxel. Para cambiarlo, cambia las letras y corre:
     node iconos/dibujar.mjs */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIBUJO = [
  '................',
  '..e..RRRRRR.....',
  '....RRRRRRRR....',
  '...RRLLRRRRRs...',
  '...RLLRRRRRRs.e.',
  '...RLRRRRRRRs...',
  '...RRRRRRRRRs...',
  '...RRRRRRRRss...',
  '....RRRRRRss....',
  '.e...RRRsss.....',
  '......ssss......',
  '.......RR.......',
  '.......h........',
  '........h.....e.',
  '..e.....h.......',
  '.......h........',
];
const COLORES = { '.': '#07071A', R: '#FF4D4D', s: '#A93440', L: '#FFBABA', h: '#9A9AC8', e: '#FFD23B' };

// archivo, tamaño y cuántos píxeles mide cada letra (lo que sobra es cielo)
const ICONOS = [
  ['icono-180.png', 180, 11],             // iPhone
  ['icono-192.png', 192, 12],
  ['icono-512.png', 512, 32],
  ['icono-redondo-512.png', 512, 22],     // Android lo recorta en círculo: el globo va más adentro
];

function png(lado, escala) {
  const margen = Math.floor((lado - DIBUJO.length * escala) / 2), crudo = Buffer.alloc(lado * (1 + lado * 3));
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const letra = (DIBUJO[Math.floor((y - margen) / escala)] || '')[Math.floor((x - margen) / escala)] || '.';
    crudo.writeUIntBE(parseInt(COLORES[letra].slice(1), 16), y * (1 + lado * 3) + 1 + x * 3, 3);
  }
  const trozo = (tipo, datos) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo), datos]), largo = Buffer.alloc(4), suma = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length); suma.writeUInt32BE(zlib.crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, suma]);
  };
  const cabeza = Buffer.alloc(13);
  cabeza.writeUInt32BE(lado, 0); cabeza.writeUInt32BE(lado, 4); cabeza[8] = 8; cabeza[9] = 2;      // 8 bits por color, sin transparencia
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cabeza), trozo('IDAT', zlib.deflateSync(crudo, { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}
for (const [archivo, lado, escala] of ICONOS) fs.writeFileSync(path.join(import.meta.dirname, archivo), png(lado, escala));
