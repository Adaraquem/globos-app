/* GLOBOS — js/07-fondo.js   (el orden de carga está en index.html)
   El fondo de la escena: el cielo según la hora, y la cordillera colombiana.
   Los otros lugares (Hong Kong, playa) están en 07b-lugares.js. */
'use strict';

/* ---------------------------------------------------------------------------
   7b. FONDO
   Se arma con dos cosas que eliges por separado: la HORA (los colores, aquí
   abajo) y el LUGAR (qué se dibuja, en 07b-lugares.js). El de siempre es la
   cordillera de noche, en capas, de atrás hacia adelante:
     1. el cielo, en bandas planas   → encima: estrellas, cometa y nubes
     2. la cordillera, con un nevado de cono casi perfecto (como el del Tolima)
     3. palmas de cera del Quindío, el árbol nacional
     4. colinas con un bosque lejano
     5. un guayacán amarillo (izquierda) y un guayacán rosado u ocobo
        (derecha), los dos en flor; frailejones, heliconias y arbustos
     6. pasto con florecitas, las flores caídas de los guayacanes y la tierra
     7. luciérnagas y pétalos que caen con el viento
   Lo quieto se pinta UNA sola vez (cuando cambia el tamaño de la pantalla) en
   dos lienzos: "fondo" (el cielo) y "paisaje" (todo lo demás, transparente
   donde se ve el cielo). En cada cuadro solo se dibuja lo que se mueve.
   Regla de la casa: colores planos, sin degradados. El paso entre dos bandas
   de color es un tramado de píxeles.
   --------------------------------------------------------------------------- */
/* --- Las horas ---
   PARA AGREGAR UNA: copia un bloque y cambia los colores. Los que no pongas salen de "noche".
     estrellas   cuántas se ven (0 = ninguna, 1 = todas)
     astro       el sol o la luna: dónde (0 a 1 del ancho y del alto), radio y colores [disco, halo]
     vida        lo que vuela cerca del suelo: 'luciernagas' o 'mariposas'
     claro       true si el cielo es claro: los textos de arriba llevan un fondo oscuro */
const HORAS = {
  noche: {
    nombre: 'Noche', estrellas: 1, astro: null, vida: 'luciernagas', claro: false,
    colores: {
      cielo: ['#07071A', '#0E0E2C', '#171748', '#2A1C62', '#46247A'],   // de arriba abajo; abajo, un resplandor morado
      bruma: COLOR_CIELO_MEZCLA, cuerda: '#8A8AC0',                       // con qué se mezclan los globos lejanos; las cuerdas
      cordillera: '#231D55', nieve: '#C2B4E8', nieveSombra: '#8C7CC2',
      montes: '#1A1846',
      colinas: '#141C3A', bosque: '#0E1430',
      palmaTronco: ['#A9A1C4', '#7E769E'], palmaHoja: ['#3F7F64', '#2B5C4C'],
      tronco: ['#6E4E3A', '#4E3628', '#33231B'],
      hojas: ['#3FA35E', '#2B7A4B', '#1C5236'],
      guayacan: ['#FFE36E', '#F2BF2C', '#B9821A'],     // guayacán amarillo: luz, color, sombra
      ocobo: ['#FFB6DE', '#EE78BA', '#A94C8E'],        // guayacán rosado: luz, color, sombra
      frailejon: ['#D4E4C6', '#A2BC98', '#6F8A6A'], frailejonTronco: ['#7A6A58', '#4F4438'],
      heliconia: ['#E8323C', '#FFD23B', '#2B7A4B'],
      florecitas: ['#FF7AC8', '#FFD23B', '#F2F0FF', '#B57BFF', '#3BD4FF'],
      pasto: ['#4DE08A', '#2FA05A', '#1F7A45'],
      tierra: ['#3A2628', '#2C1C20', '#211518'], piedra: ['#5C4440', '#4A3434'],
      nube: ['#30286C', '#4A3F8E'],
      luciernaga: ['#EEFF8C', '#6F9A36'],
    },
  },
  atardecer: {
    nombre: 'Atardecer', estrellas: 0.35, astro: { x: 0.33, y: 0.62, r: 0.075, colores: ['#FFE9A0', '#FFC46B'] }, vida: 'luciernagas', claro: true,
    colores: {
      cielo: ['#2B1B5A', '#6A2C7E', '#C2456F', '#F47B55', '#FFB85F'],
      bruma: '#A64C7C', cuerda: '#FFE0C8',
      cordillera: '#6E3570', nieve: '#FFDCC2', nieveSombra: '#D08FA6',
      montes: '#4E2860', colinas: '#3C2350', bosque: '#2C1A40',
      palmaTronco: ['#E8BFA8', '#B0808A'], palmaHoja: ['#5C8A5A', '#3E6348'],
      pasto: ['#8FCB62', '#5C9A4E', '#3E733F'],
      tierra: ['#5A3430', '#452628', '#341C20'], piedra: ['#7E5850', '#653F3E'],
      nube: ['#B0507E', '#FF9E86'],
    },
  },
  dia: {
    nombre: 'Día', estrellas: 0, astro: { x: 0.2, y: 0.27, r: 0.05, colores: ['#FFF6BF', '#FFE36E'] }, vida: 'mariposas', claro: true,
    colores: {
      cielo: ['#2F86DB', '#4BA3EC', '#74BFF6', '#A3DAFB', '#D2F0FB'],
      bruma: '#A9D5F5', cuerda: '#3F4F80',
      cordillera: '#7C9ACB', nieve: '#FFFFFF', nieveSombra: '#CBDCF3',
      montes: '#5C93A8', colinas: '#64B26E', bosque: '#418D57',
      palmaTronco: ['#F0E9DA', '#BFB39C'], palmaHoja: ['#3FA35E', '#2B7A4B'],
      tronco: ['#9A7050', '#7A5238', '#573826'],
      hojas: ['#74D166', '#3FA35E', '#2B7A4B'],
      pasto: ['#7CE86F', '#4CBF58', '#319A49'],
      tierra: ['#8F5F40', '#774B32', '#603A26'], piedra: ['#B08464', '#A07452'],
      nube: ['#E4F2FD', '#FFFFFF'],
    },
  },
};
// Los colores en uso: los de la hora y, encima, los del lugar. Los llena prepararFondo().
const PAISAJE = Object.assign({}, HORAS.noche.colores);

// Con "auto", el fondo sigue el reloj de verdad.
function horaDelFondo() {
  const elegida = apariencia().hora;
  if (elegida !== 'auto') return elegida;
  const h = new Date().getHours();
  return h >= 6 && h < 17 ? 'dia' : (h === 17 || h === 18 ? 'atardecer' : 'noche');
}
function usarColores(lugar, hora) {
  Object.assign(PAISAJE, HORAS.noche.colores, HORAS[hora].colores, (LUGARES[lugar].colores || {})[hora]);
}
let fondoPintado = '';                    // qué lugar y qué hora se ven ahora
function prepararFondo() {
  const W = escena.ancho, H = escena.alto, ySuelo = escena.ySuelo, lugar = apariencia().lugar, hora = horaDelFondo();
  usarColores(lugar, hora);
  cacheSprites.clear();                   // los globos lejanos se mezclan con el cielo, que pudo cambiar
  fondoPintado = lugar + '|' + hora;
  escena.lugar = LUGARES[lugar]; escena.hora = HORAS[hora];
  document.body.classList.toggle('cielo-claro', escena.hora.claro);

  escena.fondo = pintarCielo(W, H, ySuelo, escena.hora.astro);
  const paisaje = lienzoNuevo(W, H), c = paisaje.getContext('2d');
  escena.decorado = escena.lugar.pintar(c, W, H, ySuelo, hora) || {};
  escena.arboles = escena.decorado.arboles || [];
  escena.paisaje = paisaje;

  escena.horizonte = calcularHorizonte(c, W, H);
  prepararEstrellas(W, ySuelo);
  prepararNubes(W, ySuelo);
  prepararLuciernagas(W, ySuelo);
  escena.petalos = [];
}
// Si cambió el lugar o la hora (la elegiste, llegó de otra pestaña o anocheció), se pinta otra vez.
function revisarFondo() {
  if (escena.fondo && fondoPintado !== apariencia().lugar + '|' + horaDelFondo()) prepararFondo();
}
function pintarCordilleraColombiana(c, W, H, ySuelo) {
  pintarCordillera(c, W, ySuelo);
  pintarPalmas(c, W, ySuelo);
  pintarColinas(c, W, ySuelo);
  const arboles = pintarArboles(c, W, ySuelo);
  pintarPlantas(c, W, ySuelo);
  pintarSuelo(c, W, H, ySuelo, arboles);
  return { arboles: arboles };
}

/* --- 1. Cielo --- */
function pintarCielo(W, H, ySuelo, astro) {
  const lz = lienzoNuevo(W, H), c = lz.getContext('2d');
  const colores = PAISAJE.cielo;
  const cortes = [0, 0.34, 0.55, 0.7, 0.83].map((f) => Math.round(ySuelo * f));
  colores.forEach((color, i) => {
    c.fillStyle = color;
    c.fillRect(0, cortes[i], W, (i + 1 < cortes.length ? cortes[i + 1] : H) - cortes[i]);
  });
  for (let i = 1; i < colores.length; i++) tramar(c, W, cortes[i], colores[i], colores[i - 1]);
  if (astro) {      // el sol: un disco plano con un halo de puntos
    const x = Math.round(W * astro.x), y = Math.round(ySuelo * astro.y), r = Math.max(4, Math.round(ySuelo * astro.r)), halo = r + Math.max(2, Math.round(r * 0.4));
    c.fillStyle = astro.colores[1];
    for (let dy = -halo; dy <= halo; dy++) for (let dx = -halo; dx <= halo; dx++) if ((dx + dy) % 2 === 0 && dx * dx + dy * dy <= halo * halo) c.fillRect(x + dx, y + dy, 1, 1);
    c.fillStyle = astro.colores[0]; dibujarDisco(c, x, y, r);
  }
  return lz;
}
// El paso entre dos bandas: un tramado de píxeles en vez de un degradado
function tramar(c, W, y, colorAbajo, colorArriba) {
  for (let x = 0; x < W; x++) {
    if (x % 4 === 0) { c.fillStyle = colorAbajo; c.fillRect(x, y - 3, 1, 1); }
    if (x % 2 === 0) { c.fillStyle = colorAbajo; c.fillRect(x, y - 1, 1, 1); }
    if (x % 2 === 1) { c.fillStyle = colorArriba; c.fillRect(x, y, 1, 1); }
    if (x % 4 === 2) { c.fillStyle = colorArriba; c.fillRect(x, y + 2, 1, 1); }
  }
}

/* --- 2. Montañas --- */
// Una línea de crestas en zigzag: cimas y valles alternados, unidos con rectas
function crestas(W, yBase, alto, paso, semilla) {
  const azar = azarConSemilla(semilla);
  const perfil = new Float32Array(W);
  let x0 = -Math.round(azar() * paso), y0 = yBase - alto * azar() * 0.4, cima = true;
  while (x0 < W) {
    const x1 = x0 + Math.max(3, Math.round(paso * (0.5 + azar())));
    const y1 = cima ? yBase - alto * (0.55 + azar() * 0.45) : yBase - alto * azar() * 0.35;
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) perfil[x] = y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    x0 = x1; y0 = y1; cima = !cima;
  }
  return perfil;
}
function rellenarPerfil(c, perfil, hasta, color) {
  c.fillStyle = color;
  for (let x = 0; x < perfil.length; x++) {
    const y = Math.round(perfil[x]);
    if (y < hasta) c.fillRect(x, y, 1, hasta - y);
  }
}
function pintarCordillera(c, W, ySuelo) {
  const perfil = crestas(W, ySuelo * 0.79, ySuelo * 0.12, Math.max(12, W * 0.06), 11);
  // El nevado: un cono de laderas rectas
  const xn = Math.round(W * 0.66), yPico = Math.round(ySuelo * 0.52);
  for (let x = 0; x < W; x++) perfil[x] = Math.min(perfil[x], yPico + Math.max(0, Math.abs(x - xn) - 1) * 0.62);
  rellenarPerfil(c, perfil, ySuelo, PAISAJE.cordillera);
  // Nieve en la punta, con el borde de abajo en lenguas; el lado derecho, en sombra
  const capa = Math.max(5, Math.round(ySuelo * 0.06));
  for (let x = Math.max(0, xn - capa * 3); x <= Math.min(W - 1, xn + capa * 3); x++) {
    const arriba = Math.round(perfil[x]);
    const abajo = yPico + capa + Math.round(Math.sin(x * 1.3) * 1.5 + Math.sin(x * 0.45) * 1.5);
    if (arriba >= abajo) continue;
    c.fillStyle = x > xn ? PAISAJE.nieveSombra : PAISAJE.nieve;
    c.fillRect(x, arriba, 1, abajo - arriba);
  }
  // Los montes de adelante, más oscuros
  rellenarPerfil(c, crestas(W, ySuelo * 0.87, ySuelo * 0.09, Math.max(9, W * 0.045), 23), ySuelo, PAISAJE.montes);
}

/* --- 3. Palmas de cera --- */
function pintarPalmas(c, W, ySuelo) {
  const azar = azarConSemilla(31);
  // Lejos del centro, para que el niño y sus globos se lean bien
  const sitios = W < 260 ? [0.2, 0.78, 0.86] : [0.17, 0.24, 0.31, 0.74, 0.81];
  for (const f of sitios) {
    const x = Math.round(W * f + (azar() - 0.5) * 8);
    dibujarPalmaDeCera(c, x, Math.round(ySuelo * 0.94), Math.round(ySuelo * (0.26 + azar() * 0.14)), azar);
  }
}
// Altísima, de tronco claro, delgado y con anillos, y una copa de hojas largas que se doblan
function dibujarPalmaDeCera(c, x, yBase, alto, azar) {
  const [claro, oscuro] = PAISAJE.palmaTronco, [verde, sombra] = PAISAJE.palmaHoja;
  const curva = (azar() - 0.5) * 5, grueso = alto > 80 ? 2 : 1;
  const yCima = yBase - alto;
  for (let y = yCima; y < yBase; y++) {
    const u = (yBase - y) / alto;
    const xt = Math.round(x + curva * u * u);
    c.fillStyle = (yBase - y) % 6 === 0 ? oscuro : claro;
    c.fillRect(xt, y, 1, 1);
    if (grueso > 1) { c.fillStyle = oscuro; c.fillRect(xt + 1, y, 1, 1); }
  }
  const cx = Math.round(x + curva), cy = yCima;
  const largo = Math.max(5, Math.round(alto * 0.17));
  for (const giro of [-1.5, -1.05, -0.6, -0.2, 0.2, 0.6, 1.05, 1.5]) {
    const a = -Math.PI / 2 + giro;
    for (let s = 1; s <= largo; s++) {
      const caida = (s * s) / largo * (0.35 + Math.abs(giro) * 0.45);   // el peso dobla la hoja
      const hx = Math.round(cx + Math.cos(a) * s), hy = Math.round(cy + Math.sin(a) * s + caida);
      c.fillStyle = verde; c.fillRect(hx, hy, 1, 1);
      if (s > 2 && s % 2 === 0) { c.fillStyle = sombra; c.fillRect(hx, hy + 1, 1, 1); }   // los foliolos que cuelgan
    }
  }
  c.fillStyle = sombra; c.fillRect(cx - 1, cy, 3, 2);
}

/* --- 4. Colinas --- */
function pintarColinas(c, W, ySuelo) {
  const azar = azarConSemilla(47);
  const f1 = 0.016 + azar() * 0.01, f2 = 0.05 + azar() * 0.02, p1 = azar() * 6.28, p2 = azar() * 6.28;
  const base = ySuelo * 0.955, amp = ySuelo * 0.03;
  const perfil = new Float32Array(W);
  for (let x = 0; x < W; x++) perfil[x] = base - amp * (1 + Math.sin(x * f1 + p1)) - amp * 0.4 * (1 + Math.sin(x * f2 + p2));
  rellenarPerfil(c, perfil, ySuelo + 1, PAISAJE.colinas);
  // Un bosque lejano: copas redondas a lo largo del lomo
  c.fillStyle = PAISAJE.bosque;
  for (let x = 0; x < W; x += 2 + Math.floor(azar() * 4)) {
    const r = 1 + Math.floor(azar() * 2.5);
    dibujarDisco(c, x, Math.round(perfil[x]) + r - 1, r);
  }
}

/* --- 5. Árboles y plantas --- */
function pintarArboles(c, W, ySuelo) {
  const r = Math.round(limitar(Math.min(W * 0.15, ySuelo * 0.2), 12, 34));
  return [
    dibujarGuayacan(c, Math.round(r * 0.5), ySuelo, r, PAISAJE.guayacan, 101, 1),
    dibujarGuayacan(c, W - Math.round(r * 0.55), ySuelo, Math.round(r * 0.9), PAISAJE.ocobo, 202, -1),
  ];
}
// Un guayacán en flor: casi todo flores, pocas hojas, y las ramas asomando.
// "lado" indica hacia dónde se tuerce el tronco (1 = derecha). Devuelve dónde quedó la copa.
function dibujarGuayacan(c, x, ySuelo, r, flores, semilla, lado) {
  const azar = azarConSemilla(semilla);
  const [tClaro, tMedio, tOscuro] = PAISAJE.tronco;
  const altoTronco = Math.round(r * 1.15);
  const cx = x + Math.round(lado * r * 0.3), cy = ySuelo - altoTronco - Math.round(r * 0.3);
  const grueso = Math.max(2, Math.round(r / 6));
  for (let y = ySuelo; y >= cy; y--) {
    const u = (ySuelo - y) / (ySuelo - cy);
    const xt = Math.round(x + (cx - x) * u * u);
    const g = Math.max(1, Math.round(grueso * (1.3 - 0.6 * u)));
    const x0 = xt - (g >> 1);
    c.fillStyle = tMedio; c.fillRect(x0, y, g, 1);
    c.fillStyle = tOscuro; c.fillRect(x0 + g - 1, y, 1, 1);
    if (g > 2) { c.fillStyle = tClaro; c.fillRect(x0, y, 1, 1); }
  }
  c.fillStyle = tOscuro; c.fillRect(x - grueso - 1, ySuelo - 1, grueso * 2 + 3, 1);   // raíces
  c.fillStyle = tMedio;
  const yRamas = cy + Math.round(r * 0.3);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.6 + (azar() - 0.5) * 0.2;
    const largo = r * (0.55 + azar() * 0.35);
    dibujarLinea(c, cx, yRamas, cx + Math.cos(a) * largo, yRamas + Math.sin(a) * largo * 0.75);
  }
  const bolas = [{ x: cx, y: cy, r: r * 0.48 }];
  for (let i = 0; i < 10; i++) {
    const a = azar() * 6.283, d = 0.35 + Math.sqrt(azar()) * 0.65;
    bolas.push({ x: cx + Math.cos(a) * d * r * 0.66, y: cy + Math.sin(a) * d * r * 0.42, r: r * (0.26 + azar() * 0.2), hojas: azar() < 0.3 });
  }
  pintarCopa(c, bolas, flores, PAISAJE.hojas[2]);
  return { x: cx, y: cy, r: r, xBase: x, colores: flores };
}
// Pinta una copa hecha de bolas, con la luz de la luna desde arriba a la izquierda.
// colores = [luz, color, sombra]. colorHoja: la sombra de las bolas marcadas con "hojas" se pinta de ese color.
function pintarCopa(c, bolas, colores, colorHoja) {
  const [luz, base, sombra] = colores;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const b of bolas) { x0 = Math.min(x0, b.x - b.r); x1 = Math.max(x1, b.x + b.r); y0 = Math.min(y0, b.y - b.r); y1 = Math.max(y1, b.y + b.r); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      let normal = null, cerca = 1, bola = null;
      for (const b of bolas) {
        const dx = (x + 0.5 - b.x) / b.r, dy = (y + 0.5 - b.y) / b.r, d = dx * dx + dy * dy;
        if (d < cerca) { cerca = d; normal = [dx, dy]; bola = b; }
      }
      if (!normal) continue;
      const luzAqui = -(normal[0] * 0.55 + normal[1] * 0.85) + ((x + y) & 1 ? 0.1 : -0.1);   // tramado en los bordes de la luz
      let color = luzAqui > 0.4 ? luz : (luzAqui < -0.3 ? sombra : base);
      if (color === sombra && colorHoja && bola.hojas) color = colorHoja;
      c.fillStyle = color; c.fillRect(x, y, 1, 1);
    }
  }
}
function dentroDeBolas(bolas, x, y) {
  return bolas.some((b) => (x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 < b.r * b.r);
}
function pintarPlantas(c, W, ySuelo) {
  const azar = azarConSemilla(59);
  const alto = Math.round(limitar(ySuelo * 0.06, 7, 16));
  dibujarArbusto(c, Math.round(W * 0.12), ySuelo, Math.round(alto * 0.75), azar);
  dibujarArbusto(c, Math.round(W * 0.9), ySuelo, Math.round(alto * 0.7), azar);
  dibujarFrailejon(c, Math.round(W * 0.2), ySuelo, alto, azar);
  dibujarFrailejon(c, Math.round(W * 0.2) + Math.max(6, Math.round(alto * 0.8)), ySuelo, Math.round(alto * 0.7), azar);
  dibujarFrailejon(c, Math.round(W * 0.8), ySuelo, Math.round(alto * 0.85), azar);
  dibujarHeliconia(c, Math.round(W * 0.3), ySuelo, Math.round(alto * 1.1), azar);
  dibujarHeliconia(c, Math.round(W * 0.7), ySuelo, alto, azar);
}
function dibujarArbusto(c, x, ySuelo, r, azar) {
  const bolas = [
    { x: x, y: ySuelo - r * 0.55, r: r * 0.8 },
    { x: x - r * 0.75, y: ySuelo - r * 0.3, r: r * 0.55 },
    { x: x + r * 0.75, y: ySuelo - r * 0.35, r: r * 0.6 },
  ];
  pintarCopa(c, bolas, PAISAJE.hojas, null);
  for (let i = 0; i < r * 2; i++) {   // florecitas
    const fx = Math.round(x + (azar() - 0.5) * r * 2.4), fy = Math.round(ySuelo - azar() * r * 1.3);
    if (!dentroDeBolas(bolas, fx, fy)) continue;
    c.fillStyle = PAISAJE.florecitas[Math.floor(azar() * PAISAJE.florecitas.length)];
    c.fillRect(fx, fy, 1, 1);
  }
}
// Frailejón, la planta del páramo: tronco grueso vestido de hojas secas y una roseta plateada
function dibujarFrailejon(c, x, ySuelo, alto, azar) {
  const [claro, medio, oscuro] = PAISAJE.frailejon, [tClaro, tOscuro] = PAISAJE.frailejonTronco;
  const r = Math.max(3, Math.round(alto * 0.4));
  const yRoseta = ySuelo - alto + r;
  for (let y = yRoseta; y < ySuelo; y++) {
    c.fillStyle = y % 2 ? tClaro : tOscuro; c.fillRect(x - 1, y, 3, 1);
    c.fillStyle = tOscuro; c.fillRect(x + 1, y, 1, 1);
  }
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;      // hojas abiertas en abanico, por arriba
    for (let s = 1; s <= r; s++) {
      c.fillStyle = s === r ? claro : (s > r / 2 ? medio : oscuro);
      c.fillRect(Math.round(x + Math.cos(a) * s * 1.1), Math.round(yRoseta + Math.sin(a) * s), 1, 1);
    }
  }
  c.fillStyle = medio; c.fillRect(x - 1, yRoseta - 1, 3, 2);
  if (azar() < 0.7) {   // a veces, una flor amarilla en su tallo
    const fx = x + (azar() < 0.5 ? -1 : 1) * Math.round(r * 0.6), fy = yRoseta - r - 2;
    c.fillStyle = medio; c.fillRect(fx, fy + 1, 1, 2);
    c.fillStyle = '#FFD23B'; c.fillRect(fx - 1, fy, 3, 1); c.fillRect(fx, fy - 1, 1, 1);
  }
}
// Heliconia o platanillo: hojas grandes como de plátano y una flor roja en zigzag con puntas amarillas
function dibujarHeliconia(c, x, ySuelo, alto, azar) {
  const [rojo, amarillo, tallo] = PAISAJE.heliconia, hojas = PAISAJE.hojas;
  for (const lado of [-1, 1, -0.35]) {
    const largo = Math.round(alto * (0.7 + azar() * 0.2));
    for (let s = 0; s < largo; s++) {
      const u = s / largo;
      const hx = Math.round(x + lado * u * largo * 0.55), hy = ySuelo - s;
      const ancho = Math.round(Math.sin(u * Math.PI) * 2.2);
      c.fillStyle = hojas[1]; c.fillRect(hx - ancho, hy, ancho * 2 + 1, 1);
      c.fillStyle = hojas[0]; c.fillRect(hx, hy, 1, 1);
    }
  }
  const yTope = ySuelo - alto;
  c.fillStyle = tallo; c.fillRect(x, yTope, 1, alto);
  for (let i = 0; i < Math.max(3, Math.floor(alto / 3)); i++) {
    const y = yTope + 1 + i * 2, l = i % 2 ? 1 : -1;
    c.fillStyle = rojo; c.fillRect(x + l, y, 1, 1); c.fillRect(x + l * 2, y - 1, 1, 1);
    c.fillStyle = amarillo; c.fillRect(x + l * 2, y - 2, 1, 1);
  }
}

/* --- 6. Pasto y tierra --- */
function pintarSuelo(c, W, H, ySuelo, arboles) {
  const [p1, p2, p3] = PAISAJE.pasto, [t1, t2, t3] = PAISAJE.tierra;
  const yTierra = ySuelo + 4, alto = Math.max(1, H - yTierra);
  const corte1 = yTierra + Math.round(alto * 0.35), corte2 = yTierra + Math.round(alto * 0.7);
  c.fillStyle = t1; c.fillRect(0, yTierra, W, corte1 - yTierra);
  c.fillStyle = t2; c.fillRect(0, corte1, W, corte2 - corte1);
  c.fillStyle = t3; c.fillRect(0, corte2, W, H - corte2);
  tramar(c, W, corte1, t2, t1);
  tramar(c, W, corte2, t3, t2);
  c.fillStyle = p1; c.fillRect(0, ySuelo, W, 1);
  c.fillStyle = p2; c.fillRect(0, ySuelo + 1, W, 1);
  c.fillStyle = p3; c.fillRect(0, ySuelo + 2, W, 2);
  const azar = azarConSemilla(7);
  for (let x = 0; x < W; x++) {
    if (azar() < 0.4) {   // briznas de pasto de alturas distintas
      const h = 1 + Math.floor(azar() * azar() * 4);
      c.fillStyle = azar() < 0.6 ? p1 : p2; c.fillRect(x, ySuelo - h, 1, h);
    }
    if (azar() < 0.3) { c.fillStyle = p2; c.fillRect(x, ySuelo + 2 + (x % 2), 1, 1); }
    if (azar() < 0.5) { c.fillStyle = p3; c.fillRect(x, yTierra, 1, azar() < 0.4 ? 2 : 1); }   // raíces del pasto
    if (azar() < 0.05) {   // piedritas
      c.fillStyle = PAISAJE.piedra[azar() < 0.5 ? 0 : 1];
      c.fillRect(x, yTierra + 3 + Math.floor(azar() * Math.max(1, alto - 4)), azar() < 0.5 ? 2 : 1, 1);
    }
  }
  for (let i = 0; i < W / 9; i++) {   // florecitas sueltas (el niño se para en un lugar despejado)
    const x = Math.floor(azar() * W);
    if (Math.abs(x - W / 2) < 14) continue;
    c.fillStyle = PAISAJE.florecitas[Math.floor(azar() * PAISAJE.florecitas.length)];
    c.fillRect(x, ySuelo - 1 - Math.floor(azar() * 2), 1, 1);
  }
  for (const a of arboles) {   // la alfombra de flores caídas bajo cada guayacán
    for (let i = 0; i < a.r * 3; i++) {
      const x = Math.round(a.xBase + (azar() + azar() - 1) * a.r * 1.4);
      c.fillStyle = a.colores[azar() < 0.5 ? 0 : 1];
      c.fillRect(x, ySuelo - 1 + Math.floor(azar() * 3), 1, 1);
    }
  }
}

/* --- Dónde termina el cielo en cada columna (para no poner estrellas sobre el paisaje) --- */
function calcularHorizonte(c, W, H) {
  const datos = c.getImageData(0, 0, W, H).data;
  const tope = new Int16Array(W).fill(H);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) if (datos[(y * W + x) * 4 + 3] > 0) { tope[x] = y; break; }
  }
  return tope;
}

/* --- Lo que se mueve: estrellas, nubes, luciérnagas y pétalos --- */
function prepararEstrellas(W, ySuelo) {
  // Muchas arriba, casi ninguna abajo, y nunca encima de una montaña o un árbol
  const azar = azarConSemilla(2026);
  escena.estrellas = [];
  const cuantas = Math.round((W * ySuelo) / 620 * escena.hora.estrellas);
  for (let i = 0; i < cuantas; i++) {
    const r = azar();
    const s = {
      x: Math.floor(azar() * W), y: Math.floor(r * r * ySuelo * 0.86),
      fase: azar() * 6.28, ritmo: 0.5 + azar() * 1.6, brillante: azar() < 0.14,
    };
    if (s.y < escena.horizonte[s.x] - 2) escena.estrellas.push(s);
  }
}
function prepararNubes(W, ySuelo) {
  const azar = azarConSemilla(91);
  escena.nubes = [];
  const cuantas = Math.max(2, Math.round(W / 130));
  for (let i = 0; i < cuantas; i++) {
    const ancho = Math.round(18 + azar() * 22);
    escena.nubes.push({
      sprite: spriteNube(ancho, Math.round(ancho * 0.32), azarConSemilla(300 + i)),
      x: azar() * W, y: Math.round(ySuelo * (0.12 + azar() * 0.4)), vel: 1.2 + azar() * 2.2,
    });
  }
}
function spriteNube(ancho, alto, azar) {
  const lz = lienzoNuevo(ancho, alto), c = lz.getContext('2d');
  // Bolas de tamaños distintos, más grandes al centro; la base se corta plana
  const bolas = [], n = 4 + Math.floor(azar() * 3);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, r = Math.max(2, alto * (0.3 + azar() * 0.25) * (1.15 - Math.abs(u - 0.5) * 1.2));
    bolas.push({ x: ancho * (0.1 + u * 0.8), y: alto - 1 - r * 0.45, r: r });
  }
  const dentro = (x, y) => y >= 0 && y < alto && bolas.some((b) => ((x + 0.5 - b.x) / (b.r * 1.3)) ** 2 + ((y + 0.5 - b.y) / b.r) ** 2 <= 1);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      if (!dentro(x, y)) continue;
      c.fillStyle = dentro(x, y - 1) && dentro(x, y - 2) ? PAISAJE.nube[0] : PAISAJE.nube[1];   // el borde de arriba, iluminado
      c.fillRect(x, y, 1, 1);
    }
  }
  return lz;
}
function prepararLuciernagas(W, ySuelo) {
  const azar = azarConSemilla(77);
  escena.luciernagas = [];
  const cuantas = Math.max(5, Math.round(W / 34));
  for (let i = 0; i < cuantas; i++) {
    escena.luciernagas.push({
      x: azar() * W, y: ySuelo - 4 - azar() * Math.min(60, ySuelo * 0.28),
      fase: azar() * 6.28, ritmo: 0.6 + azar() * 0.9, radio: 4 + azar() * 8,
    });
  }
}

// Un paso de animación del fondo: de vez en cuando cae un pétalo, y el viento lo lleva
function actualizarFondo(dt) {
  const t = escena.tiempo;
  if (escena.arboles.length && escena.petalos.length < 16 && Math.random() < dt * 1.6) {
    const a = escena.arboles[Math.floor(Math.random() * escena.arboles.length)];
    const angulo = Math.random() * 6.283, d = Math.sqrt(Math.random());
    escena.petalos.push({
      x: a.x + Math.cos(angulo) * a.r * 0.6 * d, y: a.y + Math.sin(angulo) * a.r * 0.35 * d + a.r * 0.2,
      color: a.colores[Math.random() < 0.5 ? 0 : 1], fase: Math.random() * 6.28, vy: 5 + Math.random() * 5, enSuelo: 0,
    });
  }
  for (const p of escena.petalos) {
    if (p.enSuelo) { p.enSuelo += dt; continue; }
    p.x += (viento(p.x, p.y, t) * 9 + Math.sin(t * 2.3 + p.fase) * 5) * dt;   // se mece mientras cae
    p.y += p.vy * dt;
    if (p.y >= escena.ySuelo - 1) { p.y = escena.ySuelo - 1 + (Math.random() < 0.5 ? 1 : 0); p.enSuelo = dt; }
  }
  escena.petalos = escena.petalos.filter((p) => p.enSuelo < 2.5 && p.x > -4 && p.x < escena.ancho + 4);
}

// Lo que va DETRÁS del paisaje: estrellas, cometa y nubes
function dibujarCielo(c, t) {
  for (const s of escena.estrellas) {
    const encendida = Math.sin(t * s.ritmo + s.fase) > -0.3;
    c.fillStyle = s.brillante ? (encendida ? '#F2F0FF' : '#9A9AC8') : (encendida ? '#6E6EA8' : '#34346A');
    c.fillRect(s.x, s.y, 1, 1);
    if (s.brillante && Math.sin(t * s.ritmo * 0.6 + s.fase) > 0.8) {
      c.fillStyle = '#6E6EA8';
      c.fillRect(s.x - 1, s.y, 1, 1); c.fillRect(s.x + 1, s.y, 1, 1); c.fillRect(s.x, s.y - 1, 1, 1); c.fillRect(s.x, s.y + 1, 1, 1);
    }
  }
  if (escena.cometa && escena.hora.estrellas) {
    const u = t - escena.cometa.t0, x = Math.round(escena.cometa.x + u * 70), y = Math.round(escena.cometa.y + u * 26);
    c.fillStyle = '#F2F0FF'; c.fillRect(x, y, 1, 1);
    c.fillStyle = '#9A9AC8'; c.fillRect(x - 2, y - 1, 2, 1);
    c.fillStyle = '#34346A'; c.fillRect(x - 5, y - 2, 3, 1);
  }
  const W = escena.ancho;
  for (const n of escena.nubes) {
    const ancho = n.sprite.width, vuelta = W + ancho;
    const x = Math.round(((n.x + ancho + t * n.vel) % vuelta + vuelta) % vuelta - ancho);
    c.drawImage(n.sprite, x, n.y);
  }
}
// Lo que va DELANTE del paisaje (pero detrás de los globos): luciérnagas y pétalos
function dibujarVida(c, t) {
  if (escena.lugar.mover) escena.lugar.mover(c, t, escena.decorado);
  if (escena.hora.vida === 'mariposas') dibujarMariposas(c, t);
  else for (const l of escena.luciernagas) {
    const brillo = Math.sin(t * l.ritmo + l.fase);
    if (brillo < 0.1) continue;   // apagada
    const x = Math.round(l.x + Math.sin(t * 0.31 * l.ritmo + l.fase) * l.radio + viento(l.x, l.y, t) * 2);
    const y = Math.round(l.y + Math.sin(t * 0.53 + l.fase * 2) * l.radio * 0.5);
    if (brillo > 0.75) { c.fillStyle = PAISAJE.luciernaga[1]; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
    c.fillStyle = PAISAJE.luciernaga[0]; c.fillRect(x, y, 1, 1);
  }
  for (const p of escena.petalos) {
    if (p.enSuelo > 2 && Math.floor(t * 10) % 2) continue;   // parpadea antes de irse
    c.fillStyle = p.color;
    const abierto = !p.enSuelo && Math.sin(t * 6 + p.fase) > 0;   // da vueltas mientras cae
    c.fillRect(Math.round(p.x), Math.round(p.y), abierto ? 2 : 1, 1);
  }
}
// De día, donde de noche hay luciérnagas: dos alas que se abren y se cierran
function dibujarMariposas(c, t) {
  escena.luciernagas.forEach((l, i) => {
    if (i % 2) return;
    const x = Math.round(l.x + Math.sin(t * 0.4 * l.ritmo + l.fase) * l.radio * 2.2), y = Math.round(l.y + Math.sin(t * 1.1 + l.fase * 2) * l.radio * 0.6);
    c.fillStyle = PAISAJE.florecitas[i % PAISAJE.florecitas.length];
    if (Math.floor(t * 7 + l.fase) % 2) { c.fillRect(x - 1, y - 1, 1, 2); c.fillRect(x + 1, y - 1, 1, 2); } else c.fillRect(x, y - 1, 1, 2);
    c.fillStyle = '#2A1C18'; c.fillRect(x, y, 1, 1);
  });
}
