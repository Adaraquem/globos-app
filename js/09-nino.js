/* GLOBOS — js/09-nino.js   (el orden de carga está en index.html)
   El muñeco vestido con lo que elegiste, y su foto de perfil en el marcador. */
'use strict';

/* ---------------------------------------------------------------------------
   7e. EL MUÑECO
   Está de frente, con los brazos arriba: con las manos sostiene las cuerdas de
   los globos. Se arma por capas (cuerpo, ropa, pelo, cara, sombrero) con las
   piezas de 08b-ropa.js. Como nace: moreno, de rasgos indígenas, pelo negro con
   flequillo, buzo amarillo, pantalón azul, tenis rojos y mochila wayuu.
   --------------------------------------------------------------------------- */
const NINO_ANCHO = 18, NINO_ALTO = 26;
// Dónde están las manos dentro del dibujo (columna, fila): de ahí salen las cuerdas
const NINO_MANOS = { izq: [2, 0], der: [15, 0] };
const NINO_MARGEN = { x: 6, y: 4 };      // lo que puede sobresalir la ropa por los lados y por arriba

/* --- Cómo se ve: se guarda en este dispositivo, junto al sonido --- */
const APARIENCIA_INICIAL = {
  piel: 'canela', pelo: 'liso', colorPelo: COLORES_PELO[0],
  prendas: CONJUNTOS[0].prendas,         // parte → id de la prenda
  tintes: {},                            // parte → color elegido, si no es el de fábrica
  lugar: 'cordillera', hora: 'noche',    // el fondo (07-fondo.js y 07b-lugares.js)
  perfil: { tipo: 'muneco', icono: 'globo', fondo: '#171748', imagen: null, pixelada: true },
};
const esColor = (texto) => /^#[0-9a-f]{6}$/i.test(texto || '');
// Lo guardado, sin nada que ya no exista: una prenda pudo salir del catálogo o venir de otra versión.
function normalizarApariencia(guardada) {
  const g = guardada || {}, i = APARIENCIA_INICIAL, elegido = (lista, id, siNo) => (lista.some((x) => x.id === id) ? id : siNo);
  const prendas = {}, tintes = {}, puestas = g.prendas || i.prendas, p = Object.assign({}, i.perfil, g.perfil);
  for (const parte of PARTES) {
    prendas[parte.id] = elegido(ROPA[parte.id], puestas[parte.id], parte.vacio ? null : i.prendas[parte.id]);
    if (g.tintes && esColor(g.tintes[parte.id])) tintes[parte.id] = g.tintes[parte.id];
  }
  const imagen = typeof p.imagen === 'string' && p.imagen.startsWith('data:image/') ? p.imagen : null;
  return {
    piel: elegido(PIELES, g.piel, i.piel), pelo: elegido(PEINADOS, g.pelo, i.pelo), colorPelo: esColor(g.colorPelo) ? g.colorPelo : i.colorPelo,
    prendas: prendas, tintes: tintes,
    lugar: LUGARES[g.lugar] ? g.lugar : i.lugar, hora: HORAS[g.hora] || g.hora === 'auto' ? g.hora : i.hora,
    perfil: {
      tipo: (p.tipo === 'foto' && imagen) || (p.tipo === 'icono' && ICONOS_PERFIL[p.icono]) ? p.tipo : 'muneco',
      icono: ICONOS_PERFIL[p.icono] ? p.icono : i.perfil.icono, fondo: esColor(p.fondo) ? p.fondo : i.perfil.fondo, imagen: imagen, pixelada: p.pixelada !== false,
    },
  };
}
let aparienciaLeida = { de: undefined, vale: null };      // para no revisarla en cada cuadro
function apariencia() {
  const guardada = estado.dispositivo.apariencia;
  if (!aparienciaLeida.vale || aparienciaLeida.de !== guardada) aparienciaLeida = { de: guardada, vale: normalizarApariencia(guardada) };
  return aparienciaLeida.vale;
}
function cambiarApariencia(cambios) {
  estado.dispositivo.apariencia = Object.assign({}, apariencia(), cambios);
  guardarDispositivo();
}
function vestirConjunto(conjunto) {
  const prendas = {};
  for (const parte of PARTES) prendas[parte.id] = conjunto.prendas[parte.id] || null;
  return { prendas: prendas, tintes: Object.assign({}, conjunto.tintes) };
}

/* --- Armarlo ---
   Tres lienzos: lo de atrás (capas y alas), el cuerpo vestido y lo que va encima de
   los ojos. Se pintan una vez por apariencia y se guardan. */
function coloresDePrenda(prenda, tinte, piel) {
  const colores = Object.assign({}, piel, prenda.colores);
  if (tinte && prenda.tinte) for (const letra in prenda.tinte) colores[letra] = aclarar(tinte, prenda.tinte[letra]);
  return colores;
}
const munecosArmados = new Map();
function armarMuneco(a) {
  const clave = JSON.stringify([a.piel, a.pelo, a.colorPelo, a.prendas, a.tintes]);
  if (munecosArmados.has(clave)) return munecosArmados.get(clave);
  if (munecosArmados.size > 150) munecosArmados.clear();

  const piel = PIELES.find((p) => p.id === a.piel).colores, peinado = PEINADOS.find((p) => p.id === a.pelo);
  const capa = () => lienzoNuevo(NINO_ANCHO + NINO_MARGEN.x * 2, NINO_ALTO + NINO_MARGEN.y);
  const atras = capa(), cuerpo = capa(), encima = capa();
  const poner = (lz, dibujo, colores, x, y) => dibujarSprite(lz.getContext('2d'), dibujo, colores, NINO_MARGEN.x + (x || 0), NINO_MARGEN.y + y, false);
  const vestir = (lz, parte) => {
    const prenda = prendaDe(parte, a.prendas[parte]);
    if (prenda) poner(lz, prenda.dibujo, coloresDePrenda(prenda, a.tintes[parte], piel), prenda.x, prenda.y);
  };
  const cabeza = prendaDe('cabeza', a.prendas.cabeza), cara = prendaDe('cara', a.prendas.cara), espalda = prendaDe('espalda', a.prendas.espalda);

  vestir(atras, 'espalda');
  poner(cuerpo, CUERPO, piel, 0, 0);
  vestir(cuerpo, 'piernas'); vestir(cuerpo, 'pies'); vestir(cuerpo, 'torso');
  if (!(cabeza && cabeza.sinPelo)) poner(cuerpo, peinado.dibujo, { H: a.colorPelo, h: a.colorPelo === COLORES_PELO[0] ? '#3D3358' : aclarar(a.colorPelo, 0.22) }, 0, peinado.y);
  vestir(cuerpo, 'extra');
  vestir(cara && cara.debajo ? cuerpo : encima, 'cara');
  vestir(encima, 'cabeza');

  const armado = { atras: atras, cuerpo: cuerpo, encima: encima, mueve: espalda && espalda.mueve, piel: piel, ojos: (cara && cara.ojos) || '#07071A' };
  munecosArmados.set(clave, armado);
  return armado;
}

/* --- El muñeco y sus cuatro caras. "como" es otra apariencia, para probarse ropa. --- */
function dibujarNino(c, x, y, animo, t, como) {
  const m = armarMuneco(como || apariencia()), x0 = x - NINO_MARGEN.x, y0 = y - NINO_MARGEN.y;
  if (m.mueve === 'ondea') {             // la punta de la capa se mece con el viento
    const corte = NINO_MARGEN.y + 18, ancho = m.atras.width, alto = m.atras.height - corte;
    c.drawImage(m.atras, 0, 0, ancho, corte, x0, y0, ancho, corte);
    c.drawImage(m.atras, 0, corte, ancho, alto, x0 + Math.round(Math.sin(t * 1.9) * 0.9), y0 + corte, ancho, alto);
  } else c.drawImage(m.atras, x0, y0 - (m.mueve === 'aletea' ? Math.floor(t * 7) % 2 : 0));
  c.drawImage(m.cuerpo, x0, y0);

  const px = (i, j, w, h, color) => { c.fillStyle = color || '#07071A'; c.fillRect(x + i, y + j, w || 1, h || 1); };
  const ojo = (i, j, w, h) => px(i, j, w, h, m.ojos), brillo = m.ojos === '#07071A' ? '#F2F0FF' : '#07071A';
  const parpadea = (t % 4.3) > 4.14;
  // ojos rasgados, de dos píxeles de ancho
  if (parpadea) { px(6, 8, 2, 1, m.piel.f); px(10, 8, 2, 1, m.piel.f); }
  else if (animo === 'preocupado') { ojo(6, 7, 2, 2); ojo(10, 7, 2, 2); px(7, 7, 1, 1, brillo); px(11, 7, 1, 1, brillo); }   // muy abiertos
  else { ojo(6, 8, 2, 1); ojo(10, 8, 2, 1); }
  // boca
  if (animo === 'contento') { px(7, 10); px(10, 10); px(8, 11, 2, 1); }      // sonrisa
  else if (animo === 'neutro') { px(8, 10, 2, 1); }                           // línea recta
  else if (animo === 'preocupado') { px(8, 11); px(9, 10); }                  // boca torcida
  else { px(8, 10, 2, 1); px(7, 11); px(10, 11); }                            // boca hacia abajo
  c.drawImage(m.encima, x0, y0);
  // detalles
  if (animo === 'preocupado') px(13, 7 + (Math.floor(t * 2) % 2), 1, 1, '#3BD4FF');   // gota de sudor
  if (animo === 'triste') px(6, 9 + (Math.floor(t * 1.5) % 2), 1, 1, '#3BD4FF');      // lágrima
}

/* ---------------------------------------------------------------------------
   LA FOTO DE PERFIL (arriba a la izquierda)
   Puede ser la cara del muñeco, un ícono de esta lista o una foto tuya. Con ícono o
   foto, el ánimo se sigue viendo en el color del marco.
   PARA AGREGAR UN ÍCONO: un dibujo de 10×10, igual que las prendas.
   --------------------------------------------------------------------------- */
const ICONOS_PERFIL = {
  globo: { nombre: 'Globo', colores: { R: '#FF4D4D', r: '#B02F3A', W: '#FFD0D0', c: '#9A9AC8' }, dibujo: ['...RRRR...', '..RWRRRR..', '..RWRRRr..', '..RRRRRr..', '..RRRRrr..', '...RRrr...', '....rr....', '....c.....', '.....c....', '....c.....'] },
  paloma: { nombre: 'Paloma', colores: { G: '#C9D0EA', g: '#8790B8', N: '#07071A', O: '#FF9A3B' }, dibujo: ['..........', '..GGG.....', '.GNGGG....', 'OGGGGG....', '..GGGGG...', '..GGggGGG.', '..GGGggGGG', '...GGGGg..', '....O.O...', '...OO.OO..'] },
  gato: { nombre: 'Gato', colores: { O: '#FF9A3B', o: '#B8621B', N: '#07071A', P: '#FF7AC8', W: '#FFF0CF' }, dibujo: ['.O......O.', '.OO....OO.', '.OOOooOOO.', '.OOOOOOOO.', '.ONOOOONO.', '.OOWPPWOO.', '.OOWWWWOO.', '..OOWWOO..', '...oOOo...', '..........'] },
  estrella: { nombre: 'Estrella', colores: { Y: '#FFD23B', y: '#D8951B' }, dibujo: ['....YY....', '....YY....', '...YYYY...', 'YYYYYYYYYY', '.YYYYYYYy.', '..YYYYYy..', '..YYYYyy..', '.YYYyyYYy.', '.YYy..yYy.', '.y......y.'] },
  corazon: { nombre: 'Corazón', colores: { P: '#FF5C9E', p: '#B5336B', W: '#FFD0E4' }, dibujo: ['..........', '.PPP..PPP.', 'PWWPPPPPPp', 'PWPPPPPPPp', 'PPPPPPPPpp', '.PPPPPPPp.', '..PPPPpp..', '...PPpp...', '....pp....', '..........'] },
  planeta: { nombre: 'Planeta', colores: { B: '#5B8DFF', b: '#2F55B8', W: '#BFD3FF', A: '#FFC48A' }, dibujo: ['..........', '...BBBB..A', '..BWWBBBAA', '..BWBBBAb.', '..BBBAABb.', '.BBAABBbb.', '.AABBBbb..', 'AA.BBbb...', 'A.........', '..........'] },
  palma: { nombre: 'Palma de cera', colores: { V: '#4DE08A', v: '#2B7A4B', T: '#D8D0E8', t: '#8E86A8' }, dibujo: ['..VV..VV..', '.VVVVVVVV.', 'VV.vVVv.VV', 'V..vTv...V', '....T.....', '....t.....', '....T.....', '....t.....', '....T.....', '..vvtvvv..'] },
  arepa: { nombre: 'Arepa', colores: { A: '#FFE3A1', a: '#D9A84E', t: '#A8642C', Q: '#FFF7E0' }, dibujo: ['..........', '...AAAA...', '..AAtAAA..', '.AAAAAtAA.', '.AtAQQAAa.', '.AAAQQAta.', '.AAtAAAAa.', '..AAAtaa..', '...aaaa...', '..........'] },
};
const COLOR_DE_ANIMO = { contento: '#4DE08A', neutro: '#9A9AC8', preocupado: '#FFD23B', triste: '#5B8DFF' };
const FOTO_PERFIL = 96;                   // tamaño con que se guarda una foto (px)
let fotoCargada = { de: null, imagen: null };
function fotoDePerfil(direccion) {
  if (fotoCargada.de === direccion) return fotoCargada.imagen.complete ? fotoCargada.imagen : null;
  const imagen = new Image();
  fotoCargada = { de: direccion, imagen: imagen };
  imagen.onload = () => { pintarRetrato(); if (vista && vista.tipo === 'personalizar') pintarMuestras(); };
  imagen.src = direccion;
  return null;
}
// Pinta un perfil en un lienzo. El tamaño del lienzo depende de lo que lleve.
function pintarPerfil(lz, perfil, animo) {
  const lado = perfil.tipo === 'foto' ? (perfil.pixelada ? 20 : FOTO_PERFIL) : 10;
  lz.width = lado; lz.height = lado;
  const c = lz.getContext('2d');
  c.fillStyle = perfil.fondo; c.fillRect(0, 0, lado, lado);
  if (perfil.tipo === 'foto') {
    const foto = fotoDePerfil(perfil.imagen);
    if (foto) c.drawImage(foto, 0, 0, lado, lado);
  } else if (perfil.tipo === 'icono') dibujarSprite(c, ICONOS_PERFIL[perfil.icono].dibujo, ICONOS_PERFIL[perfil.icono].colores, 0, 0, false);
  else {      // solo la cabeza (columnas 4 a 13, filas 3 a 12 del dibujo)
    c.setTransform(1, 0, 0, 1, -4, -3);
    dibujarNino(c, 0, 0, animo, 0.5);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
}
function pintarRetrato() {
  const perfil = apariencia().perfil;
  pintarPerfil($('retrato'), perfil, escena.animo);
  $('boton-perfil').style.setProperty('--marco', perfil.tipo === 'muneco' ? '#2E2E78' : COLOR_DE_ANIMO[escena.animo]);
  $('boton-perfil').setAttribute('aria-label', 'Personalizar. Ánimo del muñeco: ' + escena.animo);
}
