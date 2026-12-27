/* GLOBOS — js/11-escena.js   (el orden de carga está en index.html)
   La escena: qué se ve, cómo se anima y el bucle de dibujo. */
'use strict';

/* ---------------------------------------------------------------------------
   7. ESCENA
   Se dibuja en un lienzo pequeño (píxeles "de juego") que el navegador amplía
   sin suavizar. Por eso todo se ve en píxeles gordos y nítidos.
   --------------------------------------------------------------------------- */
const CUADROS_POR_SEGUNDO = 30;   // pocos, a propósito, para que se sienta retro
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d');
const escena = {
  escala: 2,            // cuántos píxeles de pantalla mide un píxel de juego
  ancho: 0, alto: 0,    // tamaño en píxeles de juego
  ySuelo: 0, xNino: 0, yNino: 0,
  yMano: 0,             // altura en pantalla de un globo con h = 0
  yTecho: 0,            // altura en pantalla de un globo con h = 1
  dMax: 20,             // diámetro máximo de un globo
  tiempo: 0,            // segundos desde que arrancó
  fondo: null, paisaje: null,           // el cielo y el paisaje, ya pintados (ver 07-fondo.js)
  horizonte: null, estrellas: [], nubes: [], luciernagas: [], petalos: [], arboles: [],
  salto: 0,             // 1 mientras el niño da un saltito
  manos: null,          // dónde están las manos del niño en este cuadro
  vis: {},              // lo que se ve de cada globo: posición, velocidad, cuerda…
  textos: [], chispas: [], fantasmas: [],
  padreAbierto: null,   // si se está mirando dentro de un racimo, su id
  seleccion: null,      // globo señalado con el ratón o el teclado
  animo: 'contento',
  alturasPrevias: null, recienInflado: null,
  cometa: null, proximoCometa: 14,
};

/* --- Tamaño del lienzo y fondo --- */
function ajustarLienzo() {
  const anchoPantalla = window.innerWidth, altoPantalla = window.innerHeight;
  const e = limitar(Math.floor(Math.min(anchoPantalla / 150, altoPantalla / 190)), 2, 6);
  escena.escala = e;
  escena.ancho = Math.ceil(anchoPantalla / e);
  escena.alto = Math.ceil(altoPantalla / e);
  lienzo.width = escena.ancho; lienzo.height = escena.alto;
  lienzo.style.width = escena.ancho * e + 'px';
  lienzo.style.height = escena.alto * e + 'px';

  escena.dMax = limitar(Math.round(Math.min(escena.ancho, escena.alto) / 8), 14, 22);
  escena.ySuelo = escena.alto - Math.ceil(60 / e) - 5;
  escena.yNino = escena.ySuelo - NINO_ALTO;
  escena.xNino = Math.floor(escena.ancho / 2 - NINO_ANCHO / 2);
  escena.yTecho = Math.ceil(58 / e) + 10;
  const hueco = limitar(Math.round(escena.alto * 0.1), 14, 32);
  escena.yMano = escena.yNino - hueco - Math.round(escena.dMax * 0.6);
  prepararFondo();
}

/* --- Qué globos se ven ahora --- */
function globosVisibles() {
  if (escena.padreAbierto) {
    const padre = buscarGlobo(escena.padreAbierto);
    if (padre && estaEnEscena(padre) && esPadre(padre)) {
      const lista = hijosActivos(padre).map((g) => ({ globo: g, altura: g.altura, esRacimo: false, esPropio: false }));
      if (tieneTareasPropias(padre)) lista.unshift({ globo: padre, altura: padre.altura, esRacimo: false, esPropio: true });
      return lista;
    }
    escena.padreAbierto = null;
  }
  return estado.globos.filter((g) => g.estadoGlobo === 'activo' && !g.padreId)
    .map((g) => ({ globo: g, altura: alturaDe(g), esRacimo: esPadre(g), esPropio: false }));
}
function claveDe(item) { return (item.esPropio ? 'propio:' : '') + item.globo.id; }
// Con qué clave se ve un globo en la pantalla actual (un hijo, desde fuera, se ve como parte del racimo)
function claveVisibleDe(globo) {
  if (escena.padreAbierto) {
    if (globo.id === escena.padreAbierto) return 'propio:' + globo.id;
    return globo.padreId === escena.padreAbierto ? globo.id : null;
  }
  return globo.padreId || globo.id;
}
function rescateActivoDe(item) {
  if (!item.esRacimo) return rescateActivo(item.globo);
  return hijosActivos(item.globo).some(rescateActivo) || (tieneTareasPropias(item.globo) && rescateActivo(item.globo));
}
function yDeAltura(v, h) { return v.yBase - h * (v.yBase - escena.yTecho); }

/* --- Efectos --- */
function textoFlotante(texto, x, y, color) {
  escena.textos.push({ texto: limpiarParaLetras(texto), x: x, y: y, color: color || '#FFD23B', t0: escena.tiempo });
}
function lanzarChispas(x, y) {
  for (let i = 0; i < 26; i++) {
    const angulo = (i / 26) * 6.283, fuerza = 18 + (i % 5) * 7;
    escena.chispas.push({ x: x, y: y, vx: Math.cos(angulo) * fuerza, vy: Math.sin(angulo) * fuerza - 14, color: PALETA_GLOBOS[i % PALETA_GLOBOS.length], t0: escena.tiempo });
  }
}
function celebrar(v) {
  v.celebrar = false;
  textoFlotante('EN LA MANO!', v.geo.cx, v.geo.cy - v.geo.alto / 2 - 10, '#FFD23B');
  lanzarChispas(v.geo.cx, v.geo.cy);
  sonido.fanfarria();
}

/* --- Las manos del niño: de ahí salen las cuerdas de los globos en la mano --- */
function manosDelNino() {
  const y = escena.yNino - escena.salto;
  return {
    izq: { x: escena.xNino + NINO_MANOS.izq[0], y: y + NINO_MANOS.izq[1] },
    der: { x: escena.xNino + NINO_MANOS.der[0], y: y + NINO_MANOS.der[1] },
  };
}

/* --- La paloma de un globo: dónde está en este momento y cómo se dibuja --- */
function posicionPaloma(v, t) {
  const W = escena.ancho, p = v.paloma;
  const ancla = { x: v.geo.xNudo, y: v.geo.yNudo + v.geo.cuerda };   // la punta de la cuerda
  if (p.estado === 'saliendo') {   // vuela en curva desde la mano del niño hasta la cuerda
    const u = limitar((t - p.t0) / 1.3, 0, 1), e = u * u * (3 - 2 * u);
    const origen = ancla.x < W / 2 ? escena.manos.izq : escena.manos.der;
    const control = { x: (origen.x + ancla.x) / 2 + (ancla.x < origen.x ? -14 : 14), y: Math.min(origen.y, ancla.y) - 12 };
    return {
      x: (1 - e) * (1 - e) * origen.x + 2 * (1 - e) * e * control.x + e * e * ancla.x,
      y: (1 - e) * (1 - e) * origen.y + 2 * (1 - e) * e * control.y + e * e * ancla.y,
      espejo: ancla.x < origen.x, aleteo: Math.floor(t * 9) % 2, agarra: false,
    };
  }
  if (p.estado === 'yendose') {   // suelta la cuerda y se va volando
    const u = (t - p.t0) / 1.8;
    return { x: p.x + u * (W - p.x + 16), y: p.y - u * 46 - Math.sin(u * 3.14) * 10, espejo: false, aleteo: Math.floor(t * 9) % 2, agarra: false };
  }
  // junto al globo: aletea casi en el sitio y sostiene la punta de la cuerda
  return {
    x: ancla.x + Math.sin(t * 1.3 + v.fase) * 1.2, y: ancla.y + Math.sin(t * 3 + v.fase) * 1,
    espejo: false, aleteo: Math.floor(t * 4) % 2, agarra: true,
  };
}

/* --- La cuerda de un globo: amarrada a la mano si está en la mano; si no, cuelga del nudo --- */
function moverCuerdaDe(v, objetivoX, objetivoY, pasos, dtPaso) {
  const geo = v.geo, nudo = { x: geo.xNudo, y: geo.yNudo };
  if (geo.enMano) {
    const lado = geo.cx < escena.ancho / 2 ? 'izq' : 'der', mano = escena.manos[lado];
    // El largo justo para llegar al globo quieto, y un poquito más:
    // así la cuerda se tensa y se afloja cuando el globo se mece
    const quieto = nudoEnPantalla(objetivoX, objetivoY, geo.d, 0);
    const distancia = Math.hypot(quieto.x - mano.x, quieto.y - mano.y);
    const largo = distancia + 0.4 + distancia * 0.0015;
    const tramos = limitar(Math.round(largo / FISICA.cuerdaMano.largoTramo), 3, 14);
    if (!v.cuerda || v.cuerda.modo !== 'mano' || v.cuerda.lado !== lado) {
      v.cuerda = crearCuerda(mano.x, mano.y, nudo.x, nudo.y, largo, tramos);
      v.cuerda.modo = 'mano'; v.cuerda.lado = lado;
    }
    v.cuerda.largo += (largo - v.cuerda.largo) * 0.3;
    if (Math.abs(v.cuerda.puntos.length - 1 - tramos) > 1) retramar(v.cuerda, tramos);
    for (let k = 0; k < pasos; k++) moverCuerda(v.cuerda, dtPaso, mano, nudo, FISICA.cuerdaMano);
  } else {
    const largo = geo.cuerda, tramos = limitar(Math.round(largo / FISICA.cuerdaSuelta.largoTramo), 3, 10);
    if (!v.cuerda || v.cuerda.modo !== 'suelta') {
      v.cuerda = crearCuerda(nudo.x, nudo.y, nudo.x, nudo.y + largo, largo, tramos);
      v.cuerda.modo = 'suelta';
    }
    v.cuerda.largo = largo;
    if (v.cuerda.puntos.length - 1 !== tramos) retramar(v.cuerda, tramos);
    const paloma = v.paloma && v.paloma.pos && v.paloma.pos.agarra ? v.paloma.pos : null;
    for (let k = 0; k < pasos; k++) moverCuerda(v.cuerda, dtPaso, nudo, paloma, FISICA.cuerdaSuelta);
  }
}

/* --- Hacia dónde se inclina un globo --- */
// El de la mano se alinea un poco con su cuerda; el que vuela suelto se inclina hacia donde lo lleva el viento
function inclinacionDeseada(v) {
  if (v.item.esRacimo || v.geo.d < 8) return 0;
  if (v.geo.enMano && v.cuerda) {
    const p = v.cuerda.puntos, b = p[p.length - 1], a = p[p.length - 2];
    return limitar(0.22 * Math.atan2(-(a.x - b.x), a.y - b.y) - v.vx * 0.01, -0.2, 0.2);
  }
  return limitar(v.vx * 0.025 + viento(v.fx, v.fy, escena.tiempo) * 0.05, -0.25, 0.25);
}

/* --- Un paso de animación: dónde está cada cosa --- */
function actualizarEscena(dt) {
  const t = escena.tiempo, W = escena.ancho;
  const lista = globosVisibles();
  const n = lista.length;
  escena.salto = escena.animo === 'contento' && (t % 1.6) < 0.16 ? 1 : 0;   // el niño da un saltito cuando está contento
  escena.manos = manosDelNino();
  const pasos = Math.max(1, Math.ceil(dt / FISICA.paso)), dtPaso = dt / pasos;

  // Cada globo tiene su carril. Con muchos globos los carriles se estrechan y el
  // tamaño base baja, de modo que todos caben a la vez sin scroll y sin solaparse.
  const carril = n ? Math.min((W - 8) / n, escena.dMax * 1.8) : 0;
  const d0 = Math.max(4, Math.min(escena.dMax, Math.floor(carril) - 2));
  const xInicio = W / 2 - (carril * n) / 2 + carril / 2;
  const vivos = {};

  lista.forEach((item, i) => {
    const clave = claveDe(item), g = item.globo;
    vivos[clave] = true;
    const xDestino = xInicio + i * carril;
    let v = escena.vis[clave];
    if (!v) {
      const previa = escena.alturasPrevias ? escena.alturasPrevias[clave] : undefined;
      v = escena.vis[clave] = {
        clave: clave, h: previa !== undefined ? previa : item.altura, x: xDestino, fase: faseDe(g.id),
        nacio: t, inflando: escena.recienInflado === g.id, paloma: null, congeladoHasta: 0, celebrar: false, brinco: -9,
      };
      if (v.inflando) escena.recienInflado = null;
    }
    v.item = item; v.carril = carril;

    // Su carril se desliza hacia su sitio
    v.x += (xDestino - v.x) * Math.min(1, dt * 5);
    if (Math.abs(xDestino - v.x) < 0.3) v.x = xDestino;

    // Altura visible: persigue despacio a la altura real (así se VE subir y bajar)
    if (t >= v.congeladoHasta) {
      const diferencia = item.altura - v.h;
      const paso = Math.max(0.05, Math.abs(diferencia) * 1.4) * dt;
      v.h = Math.abs(diferencia) <= paso ? item.altura : v.h + Math.sign(diferencia) * paso;
    }

    // Tamaño: del 100 % en la mano al 40 % arriba, modulado por el peso
    let d = Math.max(3, Math.round(d0 * (0.76 + 0.06 * (g.peso - 1)) * (1 - 0.6 * v.h)));
    if (v.inflando) {
      const u = t - v.nacio;
      if (u >= 0.9) v.inflando = false; else d = Math.max(3, Math.round(d * crecimiento(u, g.material)));
    }

    // Dónde QUIERE estar: su carril y su altura, con una flotación lenta e individual.
    // Los que están en la mano forman un arco suave.
    const lado = (v.x - W / 2) / (W / 2);
    v.yBase = escena.yMano + Math.round(6 * lado * lado);
    const holgura = limitar((carril - d) / 6, 0.2, 1);
    const objetivoX = v.x + Math.sin(t * 0.7 + v.fase) * holgura;
    const objetivoY = yDeAltura(v, v.h) + Math.sin(t * 0.5 + v.fase * 1.7) * 1.5;

    // Dónde ESTÁ: la física lo lleva hacia allá, con el viento y su rebote (ver 08-globos.js)
    if (v.fx === undefined) { v.fx = objetivoX; v.fy = objetivoY; v.vx = 0; v.vy = 0; v.incl = 0; }
    if (v.brinco !== v.brincoVisto) {   // brinco nuevo (al completar una tarea): un empujón hacia arriba
      v.brincoVisto = v.brinco;
      if (t - v.brinco < 0.5) v.vy -= impulsoDeBrinco(g.material);
    }
    for (let k = 0; k < pasos; k++) moverGlobo(v, objetivoX, objetivoY, dtPaso, g.material, v.h, holgura);

    const cx = Math.round(v.fx), cy = Math.round(v.fy);
    const incl = item.esRacimo || d < 8 ? 0 : Math.round(v.incl * 10) / 10;
    const nudo = nudoEnPantalla(cx, cy, d, incl);
    v.geo = {
      cx: cx, cy: cy, d: d, alto: altoDeGlobo(d), incl: incl,
      enMano: v.h < 0.012 && item.altura < 0.012,
      xNudo: nudo.x, yNudo: nudo.y,
      cuerda: Math.max(4, Math.round(d * 0.85) + 2),   // largo de la cuerda cuando cuelga suelta
    };

    // La paloma de este globo
    const activo = rescateActivoDe(item);
    if (v.paloma) {
      if (v.paloma.estado === 'saliendo' && t - v.paloma.t0 >= 1.3) v.paloma.estado = 'junto';
      if (v.paloma.estado === 'junto' && !activo && v.h === item.altura && t >= v.congeladoHasta) {
        const donde = v.paloma.pos || { x: v.geo.xNudo, y: v.geo.yNudo + v.geo.cuerda };
        v.paloma = { estado: 'yendose', t0: t, x: donde.x, y: donde.y };
        if (v.celebrar) celebrar(v);
      }
      if (v.paloma && v.paloma.estado === 'yendose' && t - v.paloma.t0 > 1.8) v.paloma = null;
    } else if (activo) {
      v.paloma = { estado: 'junto', t0: t };
    }
    if (v.paloma) v.paloma.pos = posicionPaloma(v, t);

    // La cuerda, y cuánto se inclina el globo
    moverCuerdaDe(v, objetivoX, objetivoY, pasos, dtPaso);
    v.incl += (inclinacionDeseada(v) - v.incl) * Math.min(1, dt * 5);
  });
  for (const clave in escena.vis) if (!vivos[clave]) delete escena.vis[clave];
  if (escena.seleccion && !escena.vis[escena.seleccion]) escena.seleccion = null;
  escena.alturasPrevias = null;

  // Efectos que caducan
  escena.textos = escena.textos.filter((x) => t - x.t0 < 1.9);
  escena.chispas = escena.chispas.filter((x) => t - x.t0 < 1.1);
  escena.fantasmas = escena.fantasmas.filter((x) => t - x.t0 < 3);
  if (!escena.cometa && t > escena.proximoCometa) {
    escena.cometa = { x: Math.random() * W * 0.7, y: 2 + Math.random() * escena.ySuelo * 0.2, t0: t };
    escena.proximoCometa = t + 25 + Math.random() * 45;
  }
  if (escena.cometa && t - escena.cometa.t0 > 1.4) escena.cometa = null;
  actualizarFondo(dt);
}

/* --- Un cuadro: dibujar todo --- */
function dibujarEscena() {
  const c = ctx, t = escena.tiempo, W = escena.ancho;
  c.drawImage(escena.fondo, 0, 0);
  dibujarCielo(c, t);                 // estrellas, cometa y nubes
  c.drawImage(escena.paisaje, 0, 0);  // el lugar elegido: montañas o edificios, plantas y suelo
  dibujarVida(c, t);                  // lo que se mueve en ese lugar, luciérnagas y pétalos

  const items = Object.keys(escena.vis).map((k) => escena.vis[k]).filter((v) => v.geo);
  items.sort((a, b) => b.h - a.h);   // los lejanos primero, los cercanos encima

  // Demostración de la pantalla de título: una paloma cruza llevando un globo
  if (!items.length && !escena.padreAbierto) {
    const ciclo = t % 11;
    if (ciclo < 6.5) {
      const x = Math.round(-14 + (ciclo / 6.5) * (W + 28)), y = Math.round(escena.yMano - 22 + Math.sin(ciclo * 2.2) * 5);
      const color = PALETA_GLOBOS[Math.floor(t / 11) % PALETA_GLOBOS.length];
      c.fillStyle = PAISAJE.cuerda; dibujarLinea(c, x - 15, y - 3, x, y + 3);
      dibujarGlobo(c, x - 15, y - 9, 9, color, 'caucho', 0, '', -0.2);
      dibujarPaloma(c, x, y + 3, Math.floor(t * 8) % 2, false, 'titulo' + Math.floor(t / 11));
    }
  }

  // Rastro del rescate: un punto por cada día que falta. La paloma se los va "comiendo".
  for (const v of items) {
    const g = v.item.globo;
    if (v.item.esRacimo || !rescateActivo(g)) continue;
    const faltan = Math.max(0, g.rescate.diasRequeridos - g.rescate.diasCumplidos.length);
    const bajoElGlobo = v.geo.yNudo - v.geo.cy + v.geo.cuerda + 4;
    for (let k = v.h > v.item.altura + 0.01 ? 0 : 1; k <= faltan; k++) {
      const alturaPunto = faltan ? v.item.altura * (faltan - k) / faltan : 0;
      const y = Math.round(yDeAltura(v, alturaPunto)) + bajoElGlobo;
      if (k === faltan) {   // el último punto, el de la mano, es grande y parpadea
        if (Math.floor(t * 3) % 2 === 0) { c.fillStyle = '#FFD23B'; c.fillRect(v.geo.cx - 1, y - 1, 3, 3); }
      } else { c.fillStyle = '#FFE9A8'; c.fillRect(v.geo.cx, y, 1, 1); c.fillRect(v.geo.cx - 1, y, 1, 1); c.fillRect(v.geo.cx, y - 1, 1, 1); c.fillRect(v.geo.cx - 1, y - 1, 1, 1); }
    }
  }

  // Cuerdas: las de los globos en la mano llegan al niño; las de los elevados cuelgan sueltas
  c.fillStyle = PAISAJE.cuerda;
  for (const v of items) if (v.cuerda) dibujarCuerda(c, v.cuerda);

  // Globos
  for (const v of items) {
    const geo = v.geo, item = v.item, g = item.globo;
    if (item.esRacimo) {
      // Racimo: los hijos asoman por detrás y el globo del padre va al frente
      const hijos = hijosActivos(g).slice(0, 3);
      const dHijo = Math.max(3, Math.round(geo.d * 0.55));
      const sitios = [[0, -0.74], [-0.22, -0.44], [0.22, -0.44]];
      const orden = hijos.length === 1 ? [0] : (hijos.length === 2 ? [1, 2] : [0, 1, 2]);
      hijos.forEach((hijo, i) => {
        const s = sitios[orden[i]];
        dibujarGlobo(c, geo.cx + s[0] * geo.d, geo.cy + s[1] * geo.d, dHijo, hijo.color, hijo.material, Math.max(v.h, hijo.altura), '');
      });
      dibujarGlobo(c, geo.cx, geo.cy, Math.max(3, Math.round(geo.d * 0.82)), g.color, g.material, v.h, siglas(g.nombre));
    } else {
      dibujarGlobo(c, geo.cx, geo.cy, geo.d, g.color, g.material, v.h, siglas(g.nombre), geo.incl);
    }
  }

  // Globos que se sueltan a propósito: se van hacia arriba, bamboleándose con el viento
  for (const f of escena.fantasmas) {
    const u = t - f.t0;
    const bamboleo = f.d >= 8 ? Math.round(Math.sin(u * 3 + 1) * 2) / 10 : 0;
    dibujarGlobo(c, f.x + Math.round(Math.sin(u * 3) * 2 + viento(f.x, f.y, t) * u * 4), f.y - u * u * 46 - u * 14, f.d, f.color, f.material, Math.min(1, u * 0.5), '', bamboleo);
  }

  dibujarNino(c, escena.xNino, escena.yNino - escena.salto, escena.animo, t);

  // Palomas
  for (const v of items) {
    if (!v.paloma || !v.paloma.pos) continue;
    const p = v.paloma.pos;
    dibujarPaloma(c, p.x, p.y, p.aleteo, p.espejo, v.item.globo.id);
  }

  // Chispas de celebración
  for (const p of escena.chispas) {
    const u = t - p.t0;
    c.fillStyle = p.color;
    c.fillRect(Math.round(p.x + p.vx * u), Math.round(p.y + p.vy * u + 60 * u * u), 1, 1);
  }

  // Textos que suben, como los puntos de un arcade
  for (const x of escena.textos) {
    const u = t - x.t0;
    if (u > 1.4 && Math.floor(u * 12) % 2) continue;   // parpadea antes de irse
    const ancho = anchoTexto(x.texto);
    const tx = limitar(Math.round(x.x - ancho / 2), 2, W - ancho - 2), ty = Math.max(escena.yTecho - 6, Math.round(x.y - u * 7));
    c.fillStyle = '#07071A'; c.fillRect(tx - 2, ty - 2, ancho + 4, 9);
    dibujarTexto(c, x.texto, tx, ty, x.color);
  }

  // Cursor de selección y etiqueta con el nombre
  const etiqueta = $('etiqueta');
  const sel = escena.seleccion ? escena.vis[escena.seleccion] : null;
  if (sel && sel.geo) {
    const geo = sel.geo;
    const arriba = sel.item.esRacimo ? Math.round(geo.d * 1.05) : 0;
    const x0 = Math.round(geo.cx - geo.d / 2) - 2, y0 = Math.round(geo.cy - geo.alto / 2) - 2 - arriba;
    const x1 = x0 + geo.d + 3, y1 = y0 + geo.alto + 5 + arriba;
    if (Math.floor(t * 3) % 2 === 0) {
      c.fillStyle = '#FFD23B';
      for (const p of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
        c.fillRect(p[0], p[1], 1, 1); c.fillRect(p[0] + p[2], p[1], 1, 1); c.fillRect(p[0], p[1] + p[3], 1, 1);
      }
    }
    const g = sel.item.globo;
    etiqueta.textContent = g.nombre + (sel.item.esPropio ? ' (propias)' : '') + ' · ' + sel.item.altura.toFixed(2);
    etiqueta.style.left = limitar(geo.cx * escena.escala, 60, window.innerWidth - 60) + 'px';
    etiqueta.style.top = (y0 - 3) * escena.escala + 'px';
    etiqueta.style.display = 'block';
  } else if (etiqueta.style.display !== 'none') {
    etiqueta.style.display = 'none';
  }
}

/* --- El bucle --- */
let ultimoCuadro = 0;
function ciclo(ms) {
  requestAnimationFrame(ciclo);
  if (ms - ultimoCuadro < 1000 / CUADROS_POR_SEGUNDO - 2) return;
  const dt = Math.min(0.1, (ms - ultimoCuadro) / 1000);
  ultimoCuadro = ms;
  escena.tiempo += dt;
  actualizarEscena(dt);
  dibujarEscena();
}

/* --- Qué globo hay bajo el dedo o el ratón --- */
function globoEn(xPantalla, yPantalla) {
  const x = xPantalla / escena.escala, y = yPantalla / escena.escala;
  const minimo = 22 / escena.escala;   // un dedo necesita un blanco de al menos ~44 px
  let mejor = null, mejorDistancia = Infinity;
  for (const clave in escena.vis) {
    const v = escena.vis[clave];
    if (!v.geo) continue;
    const arriba = v.item.esRacimo ? v.geo.d : 0;
    const alcanceX = Math.max(v.geo.d / 2 + 2, Math.min(minimo, v.carril / 2));
    const alcanceY = Math.max(v.geo.alto / 2 + 3, minimo);
    const dx = Math.abs(x - v.geo.cx);
    const dy = y < v.geo.cy ? Math.max(0, v.geo.cy - y - arriba) : y - v.geo.cy;
    if (dx > alcanceX || dy > alcanceY) continue;
    const distancia = dx * dx + dy * dy;
    if (distancia < mejorDistancia) { mejor = v; mejorDistancia = distancia; }
  }
  return mejor;
}
