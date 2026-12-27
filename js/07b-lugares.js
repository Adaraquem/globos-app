/* GLOBOS — js/07b-lugares.js   (el orden de carga está en index.html)
   Los lugares del fondo: cordillera, Hong Kong y playa. */
'use strict';

/* ---------------------------------------------------------------------------
   7b (bis). LUGARES
   CÓMO AGREGAR UN LUGAR: escribe una función que lo pinte y súmalo a la lista
   LUGARES, al final de este archivo. Aparece solo en el panel PERSONALIZAR.

     nombre    lo que se lee en el panel
     pintar    (c, W, H, ySuelo, hora) → dibuja lo quieto, una sola vez. El muñeco se
               para en la fila ySuelo, en el centro. Puede devolver datos para "mover".
     mover     (opcional) (c, t, datos) → dibuja lo que se mueve, en cada cuadro
     colores   (opcional) { noche, atardecer, dia }: los que cambian o se suman a los
               de la hora (HORAS, en 07-fondo.js). Se leen de PAISAJE.
   Regla de la casa: colores planos, sin degradados.
   --------------------------------------------------------------------------- */

/* --- Hong Kong: la bahía, con torres detrás del agua, letreros de neón y un malecón --- */
const LETREROS = [
  // Vertical: 大吉, "mucha suerte"
  { colores: { a: '#FF5C7A' }, marco: '#FFD23B', dibujo: ['..a..', 'aaaaa', '..a..', '.a.a.', 'a...a', '.....', '..a..', 'aaaaa', '..a..', '.aaa.', '.....', '.aaa.', '.a.a.', '.aaa.'] },
  // Un tazón de fideos con palillos
  { colores: { a: '#3BD4FF', b: '#FFD23B', c: '#F2F0FF' }, marco: '#FF7AC8', dibujo: ['.....b.b.', '....b.b..', '..cbcbc..', '.ccccccc.', 'aaaaaaaaa', '.aaaaaaa.', '..aaaaa..', '...aaa...'] },
  // Un pez
  { colores: { a: '#4DE08A', b: '#07071A' }, marco: '#3BD4FF', dibujo: ['a...aaa..', 'aa.aaaaa.', '.aaaaabaa', 'aa.aaaaa.', 'a...aaa..'] },
  // Una taza de té
  { colores: { a: '#FF9A3B', b: '#F2F0FF' }, marco: '#B57BFF', dibujo: ['..b..b..', '.b..b...', 'aaaaaa..', 'aaaaaaaa', 'aaaaaa.a', 'aaaaaaaa', '.aaaa...'] },
];
function pintarHongKong(c, W, H, ySuelo) {
  const azar = azarConSemilla(852), yAgua = Math.round(ySuelo * 0.86), titilan = [];
  rellenarPerfil(c, crestas(W, ySuelo * 0.8, ySuelo * 0.26, Math.max(24, W * 0.18), 5), yAgua, PAISAJE.monte);

  const torre = (x, ancho, alto, color, lejos) => {
    const y = yAgua - alto, forma = Math.floor(azar() * 5), medio = x + (ancho >> 1);
    c.fillStyle = color; c.fillRect(x, y, ancho, alto);
    if (forma === 1) { c.fillRect(medio, y - 7, 1, 7); if (!lejos) titilan.push({ x: medio, y: y - 8, fase: azar() * 6.28, color: '#FF4D4D' }); }      // antena con luz
    else if (forma === 2) { c.fillRect(x + 1, y - 2, ancho - 2, 2); c.fillRect(x + 3, y - 4, Math.max(1, ancho - 6), 2); }            // escalonada
    else if (forma === 3) for (let k = 0; k < ancho; k++) c.fillRect(x + k, y - (k >> 1), 1, (k >> 1) + 1);                          // techo inclinado
    else if (forma === 4) for (let k = 0; k <= ancho >> 1; k++) c.fillRect(x + k, y - k, ancho - k * 2, 1);                          // en punta
    if (!lejos) { c.fillStyle = PAISAJE.torreSombra; c.fillRect(x + ancho - 2, y, 2, alto); }
    for (let wy = y + 2; wy < yAgua - 2; wy += lejos ? 4 : 3) {
      for (let wx = x + 1; wx < x + ancho - (lejos ? 1 : 3); wx += 2) {
        if (azar() > PAISAJE.encendidas * (lejos ? 0.5 : 1)) continue;
        c.fillStyle = PAISAJE.ventanas[Math.floor(azar() * PAISAJE.ventanas.length)]; c.fillRect(wx, wy, 1, 1);
        if (!lejos && azar() < 0.04) titilan.push({ x: wx, y: wy, fase: azar() * 6.28, color: color });      // alguien apaga la luz
      }
    }
  };
  for (let x = -3; x < W;) { const an = 5 + Math.floor(azar() * 5); torre(x, an, Math.round(ySuelo * (0.2 + azar() * 0.2)), PAISAJE.torresLejos[Math.floor(azar() * 2)], true); x += an + Math.floor(azar() * 3); }
  for (let x = -4; x < W;) {
    const an = 8 + Math.floor(azar() * 8), alto = ySuelo * (azar() < 0.18 ? 0.42 + azar() * 0.1 : 0.12 + azar() * 0.22);
    torre(x, an, Math.round(alto), PAISAJE.torres[Math.floor(azar() * PAISAJE.torres.length)], false);
    x += an + 1 + Math.floor(azar() * 5);
  }

  // La bahía, con los reflejos de la ciudad
  const [a1, a2, a3] = PAISAJE.agua;
  c.fillStyle = a1; c.fillRect(0, yAgua, W, ySuelo - yAgua);
  c.fillStyle = a3; c.fillRect(0, yAgua, W, 1);
  for (let i = 0; i < W * 0.7; i++) {
    const y = yAgua + 1 + Math.floor(azar() * (ySuelo - yAgua - 1));
    c.fillStyle = azar() < 0.4 ? PAISAJE.reflejos[Math.floor(azar() * PAISAJE.reflejos.length)] : a2;
    c.fillRect(Math.floor(azar() * W), y, 1 + Math.floor(azar() * 4), 1);
  }

  // El malecón: baranda, borde y losas
  const [p1, p2, p3, p4] = PAISAJE.piso;
  c.fillStyle = PAISAJE.baranda;
  c.fillRect(0, ySuelo - 8, W, 1); c.fillRect(0, ySuelo - 5, W, 1);
  for (let x = (W >> 1) % 12; x < W; x += 12) { c.fillRect(x, ySuelo - 9, 2, 9); }
  c.fillStyle = p1; c.fillRect(0, ySuelo, W, 2);
  c.fillStyle = p2; c.fillRect(0, ySuelo + 2, W, H - ySuelo - 2);
  for (let y = ySuelo + 2, fila = 0; y < H; y += 5, fila++) {
    c.fillStyle = p3; c.fillRect(0, y + 4, W, 1);
    for (let x = fila % 2 ? 7 : 0; x < W; x += 14) c.fillRect(x, y, 1, 4);
    c.fillStyle = p4;
    for (let x = fila % 2 ? 8 : 1; x < W; x += 14) if (azar() < 0.25) c.fillRect(x, y, 13, 4);
  }

  // Dos edificios viejos a los lados, con ropa tendida y letreros
  const ancho = Math.round(limitar(W * 0.13, 14, 40)), neones = [];
  for (const lado of [0, 1]) {
    const x = lado ? W - ancho : 0, alto = Math.round(ySuelo * (lado ? 0.46 : 0.54)), y = ySuelo - alto;
    c.fillStyle = PAISAJE.viejo[lado]; c.fillRect(x, y, ancho, alto);
    c.fillStyle = PAISAJE.viejoSombra; c.fillRect(lado ? x : x + ancho - 2, y, 2, alto); c.fillRect(x, y, ancho, 2);
    c.fillRect(x + 4, y - 5, 6, 5); c.fillRect(x + 5, y - 7, 4, 2);                        // el tanque del agua
    for (let wy = y + 5; wy < ySuelo - 12; wy += 9) {
      for (let wx = x + 3; wx < x + ancho - 6; wx += 7) {
        c.fillStyle = azar() < PAISAJE.encendidas ? PAISAJE.ventanas[0] : PAISAJE.viejoSombra; c.fillRect(wx, wy, 4, 4);
        const r = azar();
        if (r < 0.3) { c.fillStyle = '#B4B4C8'; c.fillRect(wx + 1, wy + 5, 3, 2); }          // aire acondicionado
        else if (r < 0.65) for (let k = 0; k < 3; k++) { c.fillStyle = PAISAJE.florecitas[Math.floor(azar() * 5)]; c.fillRect(wx + k * 2 - 1, wy + 5, 1, 2); }      // ropa tendida
      }
    }
    c.fillStyle = PAISAJE.ventanas[0]; c.fillRect(x + 2, ySuelo - 9, ancho - 4, 9);          // la tienda de abajo
    c.fillStyle = lado ? '#1F9E8A' : '#D9489C';
    for (let k = 0; k < ancho; k++) c.fillRect(x + k, ySuelo - 12, 1, k % 4 < 2 ? 4 : 3);      // el toldo
    for (const [n, altura] of [[lado * 2, 0.1], [lado * 2 + 1, 0.52]]) {                        // dos letreros que salen hacia la calle
      const l = LETREROS[n], w = l.dibujo[0].length + 4, h = l.dibujo.length + 4;
      const lx = lado ? x - w + 4 : x + ancho - 4, ly = y + Math.round(alto * altura);
      if (ly + h > ySuelo - 12) continue;
      c.fillStyle = '#0B0B1E'; c.fillRect(lx, ly, w, h);
      neones.push({ letrero: l, x: lx, y: ly, w: w, h: h, fase: azar() * 20 });
    }
  }
  return { titilan: titilan, neones: neones, yAgua: yAgua, canal: [ancho, W - ancho * 2] };
}
const JUNCO = { colores: { R: '#E8453C', r: '#A92A34', M: '#6E4030', m: '#4A2A22', L: '#FFD23B' }, dibujo: [
  '......RR.........', '.....RRRR...RR...', '....RRRRR..RRRR..', '....rrrrr..RRRR..', '...RRRRRR..rrrr..', '...RRRRRR.RRRRR..', '...rrrrrr.RRRRR..', '...RRRRRR.rrrrr..', '.....m......m....',
  'MM...m......m..MM', 'MMMMMMMMMMMMMMMM.', '.MMLMMMLMMMLMMM..', '..mmmmmmmmmmmm...'] };
const TRANSBORDADOR = { colores: { W: '#F2F0FF', G: '#1F9E6A', g: '#14694A', L: '#FFD23B', N: '#3A3A5E' }, dibujo: [
  '.......NN........', '.......NN........', '..WWWWWWWWWWWWW..', '..WLWLWLWLWLWLW..', '.WWWWWWWWWWWWWWW.', '.GLGLGLGLGLGLGLG.', 'GGGGGGGGGGGGGGGGG', '.ggggggggggggggg.'] };
function moverHongKong(c, t, d) {
  for (const l of d.titilan) if (Math.sin(t * 0.8 + l.fase) > 0.2) { c.fillStyle = l.color; c.fillRect(l.x, l.y, 1, 1); }
  // Los barcos cruzan la bahía por detrás de los edificios de los lados
  c.save(); c.beginPath(); c.rect(d.canal[0], 0, d.canal[1], escena.alto); c.clip();
  const vuelta = escena.ancho + 60, yBarco = d.yAgua + Math.round((escena.ySuelo - 9 - d.yAgua) * 0.6);
  const cruzar = (barco, vel, desde, y, espejo) => {
    const x = ((t * vel + desde) % vuelta + vuelta) % vuelta - 30;
    dibujarSprite(c, barco.dibujo, barco.colores, Math.round(espejo ? escena.ancho - x : x), y - barco.dibujo.length + Math.round(Math.sin(t * 1.4 + desde) * 0.6), espejo);
  };
  cruzar(TRANSBORDADOR, 5, 40, yBarco, true);
  cruzar(JUNCO, 3, 90, yBarco + 3, false);
  c.restore();
  for (const n of d.neones) {
    const falla = (t + n.fase) % 9 < 0.5 && Math.floor(t * 14) % 2;      // de vez en cuando parpadea
    if (falla) continue;
    c.fillStyle = n.letrero.marco;
    c.fillRect(n.x, n.y, n.w, 1); c.fillRect(n.x, n.y + n.h - 1, n.w, 1); c.fillRect(n.x, n.y, 1, n.h); c.fillRect(n.x + n.w - 1, n.y, 1, n.h);
    dibujarSprite(c, n.letrero.dibujo, n.letrero.colores, n.x + 2, n.y + 2, false);
  }
}

/* --- La playa: mar Caribe, islas, cocoteros y un velero --- */
function pintarPlaya(c, W, H, ySuelo) {
  const azar = azarConSemilla(575), yMar = Math.round(ySuelo * 0.7), yArena = Math.round(ySuelo * 0.93);
  rellenarPerfil(c, crestas(W, yMar + 2, ySuelo * 0.09, Math.max(30, W * 0.22), 8).map((y) => (y > yMar - ySuelo * 0.03 ? H : y)), yMar, PAISAJE.isla);
  const [m1, m2, m3, espuma] = PAISAJE.mar, corte1 = yMar + Math.round((yArena - yMar) * 0.35), corte2 = yMar + Math.round((yArena - yMar) * 0.75);
  c.fillStyle = m1; c.fillRect(0, yMar, W, corte1 - yMar);
  c.fillStyle = m2; c.fillRect(0, corte1, W, corte2 - corte1);
  c.fillStyle = m3; c.fillRect(0, corte2, W, yArena - corte2);
  tramar(c, W, corte1, m2, m1); tramar(c, W, corte2, m3, m2);
  c.fillStyle = PAISAJE.brilloMar;
  for (let i = 0; i < W * 0.35; i++) c.fillRect(Math.floor(azar() * W), yMar + 1 + Math.floor(azar() * (corte2 - yMar)), 1 + Math.floor(azar() * 3), 1);

  const [s1, s2, s3] = PAISAJE.arena;
  c.fillStyle = s2; c.fillRect(0, yArena, W, 1);                                  // arena mojada
  c.fillStyle = s1; c.fillRect(0, yArena + 1, W, H - yArena);
  const corte = ySuelo + Math.round((H - ySuelo) * 0.4);
  c.fillStyle = s2; c.fillRect(0, corte, W, H - corte); tramar(c, W, corte, s2, s1);
  for (let i = 0; i < W * 1.2; i++) { c.fillStyle = azar() < 0.5 ? s2 : s3; c.fillRect(Math.floor(azar() * W), yArena + 3 + Math.floor(azar() * (H - yArena - 3)), 1, 1); }
  for (let i = 0; i < W / 16; i++) {      // conchas y estrellas de mar
    const x = Math.floor(azar() * W), y = ySuelo + 2 + Math.floor(azar() * 6);
    c.fillStyle = PAISAJE.florecitas[Math.floor(azar() * 5)]; c.fillRect(x, y, 2, 1);
    if (azar() < 0.4) { c.fillRect(x - 1, y, 4, 1); c.fillRect(x, y - 1, 1, 3); }
  }
  // La sombrilla y la toalla
  const sx = Math.round(W * 0.77), r = Math.round(limitar(ySuelo * 0.07, 7, 13));
  c.fillStyle = '#F2F0FF'; c.fillRect(sx, ySuelo - r * 2, 1, r * 2);
  for (let dy = 0; dy < r * 0.7; dy++) {
    const w = Math.round(Math.sqrt(1 - ((r * 0.7 - dy) / (r * 0.7)) ** 2 * 0.95) * r);
    for (let k = -w; k <= w; k++) { c.fillStyle = Math.floor((k / (w || 1) + 1) * 2.5) % 2 ? '#F2F0FF' : '#E8457A'; c.fillRect(sx + k, ySuelo - r * 2 + dy, 1, 1); }
  }
  for (let k = 0; k < r * 2; k++) { c.fillStyle = k % 4 < 2 ? '#3BD4C8' : '#FFD23B'; c.fillRect(sx + 2 + k, ySuelo - 1, 1, 2); }

  const alto = Math.round(limitar(ySuelo * 0.44, 40, 110));
  dibujarCocotero(c, Math.round(W * 0.05), ySuelo + 1, alto, 1, azar);
  dibujarCocotero(c, Math.round(W * 0.95), ySuelo + 1, Math.round(alto * 0.84), -1, azar);
  dibujarCocotero(c, Math.round(W * 0.13), ySuelo, Math.round(alto * 0.6), 1, azar);
  return { yMar: yMar, yArena: yArena, corte: corte1, espuma: espuma };
}
// Tronco inclinado con anillos, hojas que caen y cocos
function dibujarCocotero(c, x, yBase, alto, lado, azar) {
  const [claro, oscuro] = PAISAJE.tronco, [luz, verde, sombra] = PAISAJE.hojas, cx = x + Math.round(lado * alto * 0.24), cy = yBase - alto;
  for (let y = cy; y < yBase; y++) {
    const u = (yBase - y) / alto, xt = Math.round(x + (cx - x) * Math.pow(u, 1.6)), g = u < 0.08 ? 4 : (u < 0.5 ? 3 : 2);
    c.fillStyle = (yBase - y) % 5 === 0 ? oscuro : claro; c.fillRect(xt, y, g, 1);
    c.fillStyle = oscuro; c.fillRect(xt + g - 1, y, 1, 1);
  }
  const largo = Math.round(alto * 0.36);
  for (const giro of [-1.75, -1.2, -0.65, -0.1, 0.45, 1, 1.55, 1.95]) {
    const a = -Math.PI / 2 + giro + (azar() - 0.5) * 0.2;
    for (let s = 1; s <= largo; s++) {
      const hx = Math.round(cx + Math.cos(a) * s), hy = Math.round(cy + Math.sin(a) * s * 0.8 + (s * s) / largo * 0.75);
      c.fillStyle = s % 3 ? verde : luz; c.fillRect(hx, hy, 2, 1);
      c.fillStyle = sombra; c.fillRect(hx, hy + 1, 1, s < largo * 0.8 ? 2 : 1);
    }
  }
  c.fillStyle = '#6E4030'; c.fillRect(cx - 2, cy + 2, 2, 2); c.fillRect(cx + 2, cy + 2, 2, 2); c.fillRect(cx, cy + 3, 2, 2);
}
const VELERO = { colores: { W: '#F2F0FF', P: '#FF7AC8', M: '#8A5A3C', m: '#54341F' }, dibujo: [
  '.....m......', '....WmP.....', '....WmPP....', '...WWmPPP...', '..WWWmPPPP..', '..WWWmPPPPP.', '.WWWWm......', '.....m......', 'MMMMMMMMMMMM', '.MMMMMMMMMM.', '..mmmmmmmm..'] };
function moverPlaya(c, t, d) {
  const W = escena.ancho, vuelta = W + 40, x = Math.round((t * 2.5 + W * 0.45) % vuelta - 20);
  dibujarSprite(c, VELERO.dibujo, VELERO.colores, x, d.corte - 9 + Math.round(Math.sin(t * 1.3) * 0.7), false);
  // Las olas que llegan: líneas de espuma que avanzan y se recogen
  c.fillStyle = d.espuma;
  for (let k = 0; k < 3; k++) {
    const avance = (t * 0.16 + k / 3) % 1, y0 = d.corte + (d.yArena + 2 - d.corte) * avance;
    if (avance > 0.94) continue;
    for (let i = 0; i < W; i++) if ((i * 7 + k * 13) % 23 < 4 + avance * 17) c.fillRect(i, Math.round(y0 + Math.sin(i * 0.09 + k * 2 + t * 0.4) * 1.4), 1, 1);
  }
  if (escena.hora.vida === 'mariposas') return;
  c.fillStyle = PAISAJE.brilloMar;      // el reflejo de la noche, temblando
  for (let i = 0; i < 14; i++) if (Math.sin(t * 2 + i * 1.7) > 0) c.fillRect(Math.round(W * 0.6 + Math.sin(i * 2.1) * (3 + i * 0.5)), d.yMar + 2 + i, 2 + (i % 3), 1);
}

/* --- La lista --- */
const LUGARES = {
  cordillera: { nombre: 'Cordillera', pintar: pintarCordilleraColombiana },
  'hong-kong': {
    nombre: 'Hong Kong', pintar: pintarHongKong, mover: moverHongKong,
    colores: {
      noche: {
        cielo: ['#080A1F', '#10153A', '#1D1F58', '#40266E', '#7A2F7C'], monte: '#12142E', torresLejos: ['#23275E', '#2B2F6C'],
        torres: ['#303678', '#3A4288', '#29306A', '#46367E'], torreSombra: '#1C2050', ventanas: ['#FFE08A', '#FFF3C4', '#8FE3FF', '#FFB35C'], encendidas: 0.5,
        agua: ['#141B4A', '#222C68', '#3A3F8A'], reflejos: ['#FF7AC8', '#FFD23B', '#3BD4FF', '#7A5BD0'], baranda: '#8A8AC0',
        piso: ['#7676A6', '#3A3A62', '#2A2A4C', '#42426E'], viejo: ['#4A3560', '#2F4A66'], viejoSombra: '#1E1A3A',
      },
      atardecer: {
        monte: '#4A2A5C', torresLejos: ['#8E4678', '#9C5080'], torres: ['#5E3570', '#6E3E7A', '#523068', '#7C4474'], torreSombra: '#3E2456', ventanas: ['#FFE08A', '#FFD0A0', '#FFF3C4'], encendidas: 0.4,
        agua: ['#8A3F70', '#B85A70', '#FFB070'], reflejos: ['#FFC46B', '#FFE0A0', '#6A2C7E'], baranda: '#E8B8B0',
        piso: ['#C08A8A', '#6E4460', '#54324E', '#7C5068'], viejo: ['#7A4458', '#5C4A74'], viejoSombra: '#38203E',
      },
      dia: {
        monte: '#5FA37E', torresLejos: ['#A8C4E2', '#B8D0EA'], torres: ['#8FAED0', '#A3BEDB', '#7C9CC4', '#C4D3E4'], torreSombra: '#6786B0', ventanas: ['#DDF0FF', '#5F7FAE', '#5F7FAE'], encendidas: 0.75,
        agua: ['#3E9CC0', '#5AB6D6', '#A6E0F0'], reflejos: ['#C4EEF8', '#8FD4E8'], baranda: '#F2F0FF',
        piso: ['#E8E2D4', '#BDB5A6', '#A0988A', '#CCC4B4'], viejo: ['#E0A08A', '#9CC4B4'], viejoSombra: '#7A6A78',
      },
    },
  },
  playa: {
    nombre: 'Playa', pintar: pintarPlaya, mover: moverPlaya,
    colores: {
      noche: { isla: '#1A1846', mar: ['#14205A', '#1B3272', '#25508C', '#B8D8F0'], brilloMar: '#6E7EC8', arena: ['#8A7A9A', '#6E5F84', '#5A4C70'] },
      atardecer: { isla: '#6E3570', mar: ['#B04A72', '#8A4080', '#6A4490', '#FFE0C8'], brilloMar: '#FFC46B', arena: ['#E0A078', '#BD7E68', '#9C6260'] },
      dia: { isla: '#5FA37E', mar: ['#1E86C4', '#2FAED0', '#6ADCD8', '#FFFFFF'], brilloMar: '#A6ECF4', arena: ['#FFE6B0', '#F0CC8C', '#D8AE6C'] },
    },
  },
};
