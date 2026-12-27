/* GLOBOS — js/08-globos.js   (el orden de carga está en index.html)
   El globo: su dibujo y su física (viento, resortes y cuerdas). */
'use strict';

/* ---------------------------------------------------------------------------
   7c. GLOBOS
   El dibujo de cada globo se genera una vez y se guarda (cacheSprites) para
   no repetir el trabajo. Puede salir un poco inclinado: la elipse se calcula
   ya girada, píxel a píxel, para que siga viéndose nítida.
   --------------------------------------------------------------------------- */
const cacheSprites = new Map();
function altoDeGlobo(d) { return Math.round(d * 1.18); }
function nudoDeGlobo(d) { return d >= 7 ? 2 : (d >= 5 ? 1 : 0); }
// inclinacion: en radianes; positiva = la punta se va a la derecha
function spriteGlobo(d, color, material, nivel, inclinacion) {
  const incl = inclinacion || 0;
  const clave = d + '|' + color + '|' + material + '|' + nivel + '|' + incl;
  if (cacheSprites.has(clave)) return cacheSprites.get(clave);
  const alto = altoDeGlobo(d), nudo = nudoDeGlobo(d);
  const margen = incl ? Math.ceil(alto * 0.25) + 1 : 0;   // espacio para que quepa girado
  const lz = lienzoNuevo(d + margen * 2, alto + nudo + margen * 2);
  const c = lz.getContext('2d');
  const cielo = aRgb(PAISAJE.bruma), puro = aRgb(color);
  const desvaido = (nivel / 10) * MEZCLA_MAXIMA;          // se mezcla con el cielo según la altura
  const esVidrio = material === 'vidrio', esOscuro = claridad(puro) < 0.3;
  const base = aCss(mezclaRgb(esVidrio ? mezclaRgb(puro, cielo, 0.28) : puro, cielo, desvaido));
  const sombra = aCss(mezclaRgb(mezclaRgb(puro, aRgb('#07071A'), esVidrio ? 0.5 : 0.34), cielo, desvaido));
  const luz = aCss(mezclaRgb(mezclaRgb(puro, [255, 255, 255], 0.62), cielo, desvaido));
  const borde = esVidrio ? luz : aCss(mezclaRgb(mezclaRgb(puro, [255, 255, 255], 0.35), cielo, desvaido));
  const rx = d / 2, ry = alto / 2;
  const seno = Math.sin(incl), coseno = Math.cos(incl);
  // De un píxel de la imagen a coordenadas del globo derecho (centro en 0,0)…
  const local = (x, y) => {
    const dx = x + 0.5 - margen - rx, dy = y + 0.5 - margen - ry;
    return [dx * coseno + dy * seno, -dx * seno + dy * coseno];
  };
  const dentro = (x, y) => { const p = local(x, y), nx = p[0] / rx, ny = p[1] / ry; return nx * nx + ny * ny <= 1; };
  // …y al revés: pinta un píxel del globo derecho donde cae una vez girado
  const pixel = (x, y, ancho) => {
    for (let k = 0; k < (ancho || 1); k++) {
      const dx = x + k + 0.5 - rx, dy = y + 0.5 - ry;
      c.fillRect(Math.floor(margen + rx + dx * coseno - dy * seno), Math.floor(margen + ry + dx * seno + dy * coseno), 1, 1);
    }
  };

  for (let y = 0; y < lz.height; y++) {
    for (let x = 0; x < lz.width; x++) {
      if (!dentro(x, y)) continue;
      const p = local(x, y);
      let color = base;
      if (d >= 6) {   // sombra plana abajo a la derecha
        const sx = (p[0] + d * 0.16) / rx, sy = (p[1] + alto * 0.14) / ry;
        if (sx * sx + sy * sy > 1) color = sombra;
      }
      // el vidrio se reconoce por su borde claro; un globo muy oscuro lleva uno para no perderse en la noche
      if ((esVidrio || esOscuro) && d >= 6 && (!dentro(x - 1, y) || !dentro(x + 1, y) || !dentro(x, y - 1) || !dentro(x, y + 1))) color = borde;
      c.fillStyle = color; c.fillRect(x, y, 1, 1);
    }
  }
  if (d >= 8) {       // una marca plana de luz (no es un brillo realista)
    const bx = Math.round(d * 0.25), by = Math.round(alto * 0.22);
    c.fillStyle = luz;
    if (esVidrio) { pixel(bx + 1, by); pixel(bx, by + 1); if (d >= 12) pixel(bx + 2, by + 3); }
    else { for (let j = 0; j < (d >= 14 ? 3 : 2); j++) pixel(bx, by + j, d >= 14 ? 2 : 1); }
  }
  const xc = Math.floor((d - 1) / 2), par = d % 2 === 0 ? 1 : 0;
  c.fillStyle = sombra;
  if (nudo >= 1) pixel(xc, alto, 1 + par);
  if (nudo >= 2) pixel(xc - 1, alto + 1, 3 + par);

  const sp = { lienzo: lz, alto: alto, nudo: nudo, margen: margen };
  cacheSprites.set(clave, sp);
  return sp;
}
function dibujarGlobo(c, cx, cy, d, color, material, h, texto, inclinacion) {
  const sp = spriteGlobo(d, color, material, Math.round(limitar(h, 0, 1) * 10), inclinacion);
  const x = Math.round(cx - d / 2) - sp.margen, y = Math.round(cy - sp.alto / 2) - sp.margen;
  c.drawImage(sp.lienzo, x, y);
  if (texto && d >= 6) {
    const caben = Math.min(texto.length, Math.floor((d - 1) / 4));
    if (caben > 0) {
      const t = texto.slice(0, caben);
      dibujarTexto(c, t, Math.round(cx - anchoTexto(t) / 2), Math.round(cy - 3), claridad(aRgb(color)) < 0.3 ? '#F2F0FF' : '#07071A');
    }
  }
}
// Dónde queda el nudo (de ahí sale la cuerda), según el tamaño y la inclinación
function nudoEnPantalla(cx, cy, d, inclinacion) {
  const alto = altoDeGlobo(d), nudo = nudoDeGlobo(d);
  const ox = Math.floor((d - 1) / 2) + 0.5 - d / 2, oy = alto / 2 + nudo;
  const s = Math.sin(inclinacion || 0), co = Math.cos(inclinacion || 0);
  return {
    x: Math.round(cx - d / 2) + Math.round(d / 2 + ox * co - oy * s - 0.5),
    y: Math.round(cy - alto / 2) + Math.round(alto / 2 + ox * s + oy * co),
  };
}

/* ---------------------------------------------------------------------------
   FÍSICA
   Cada globo quiere estar en su sitio (su carril y su altura) y un resorte lo
   lleva hacia allá. El viento lo empuja de lado, más cuanto más alto está.
     - Caucho: rebota. El resorte casi no lo frena y oscila un poco antes de
       quedarse quieto.
     - Vidrio: no rebota. Llega a su sitio y se queda.
   Las cuerdas son cadenas de puntos que cuelgan con la gravedad y se mecen
   con el viento (integración de Verlet). Las de los globos en la mano van
   amarradas al niño y al globo; las de los elevados cuelgan sueltas, salvo
   cuando una paloma las agarra.
   --------------------------------------------------------------------------- */
const FISICA = {
  paso: 1 / 120,                                   // la física avanza en pasitos fijos, para que sea estable
  caucho: { rigidez: 14, freno: 3.4, brinco: 30 }, // freno bajo: oscila (rebota)
  vidrio: { rigidez: 16, freno: 7.2, brinco: 14 }, // freno alto: no oscila
  // Las cuerdas de la mano van tensas (el globo tira hacia arriba): pesan menos y se corrigen más veces
  cuerda: { gravedad: 120, roce: 0.985, viento: 30 },
  cuerdaMano: { peso: 0.3, vueltas: 30, largoTramo: 10 },
  cuerdaSuelta: { peso: 1, vueltas: 10, largoTramo: 2.5 },
};

// Una brisa que cambia despacio, con ráfagas de vez en cuando. Positivo = hacia la derecha.
function viento(x, y, t) {
  const brisa = Math.sin(t * 0.11) * 0.6 + Math.sin(t * 0.29 + 1.3) * 0.3;
  const remolino = Math.sin(x * 0.03 + y * 0.02 - t * 0.8) * 0.35;
  const rafaga = Math.pow(Math.max(0, Math.sin(t * 0.05 + 2)), 8) * 1.4;
  return brisa + remolino + rafaga;
}

// Un pasito para un globo: resorte hacia su sitio, freno y viento.
// holgura (0 a 1): con carriles estrechos se mece menos, para no chocar con los vecinos.
function moverGlobo(v, objetivoX, objetivoY, dt, material, h, holgura) {
  const f = FISICA[material] || FISICA.caucho;
  const empuje = viento(v.fx, v.fy, escena.tiempo) * (10 + 24 * h) * holgura;
  v.vx += (f.rigidez * (objetivoX - v.fx) - f.freno * v.vx + empuje) * dt;
  v.vy += (f.rigidez * (objetivoY - v.fy) - f.freno * v.vy) * dt;
  v.fx += v.vx * dt;
  v.fy += v.vy * dt;
}
function impulsoDeBrinco(material) { return (FISICA[material] || FISICA.caucho).brinco; }

// Cómo crece un globo al inflarse (u = segundos desde que nació): el caucho se pasa un poquito y vuelve
function crecimiento(u, material) {
  if (material === 'vidrio') return 1 - Math.exp(-7 * u) * (1 + 7 * u);
  return 1 - Math.exp(-6 * u) * Math.cos(11 * u);
}

/* --- Cuerdas --- */
function crearCuerda(x0, y0, x1, y1, largo, tramos) {
  const puntos = [];
  for (let i = 0; i <= tramos; i++) {
    const u = i / tramos, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
    puntos.push({ x: x, y: y, ax: x, ay: y });   // ax, ay: dónde estaba el punto en el paso anterior
  }
  return { puntos: puntos, largo: largo };
}
// Cambia el número de tramos sin que la cuerda salte: reparte los puntos nuevos sobre la que ya hay
function retramar(cuerda, tramos) {
  const p = cuerda.puntos, acumulado = [0];
  for (let i = 1; i < p.length; i++) acumulado.push(acumulado[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y));
  const total = acumulado[acumulado.length - 1] || 1, nuevos = [];
  let j = 0;
  for (let i = 0; i <= tramos; i++) {
    const meta = total * i / tramos;
    while (j < p.length - 2 && acumulado[j + 1] < meta) j++;
    const u = limitar((meta - acumulado[j]) / ((acumulado[j + 1] - acumulado[j]) || 1), 0, 1);
    const x = p[j].x + (p[j + 1].x - p[j].x) * u, y = p[j].y + (p[j + 1].y - p[j].y) * u;
    nuevos.push({ x: x, y: y, ax: x, ay: y });
  }
  cuerda.puntos = nuevos;
}
// Un pasito para una cuerda. "inicio" y "fin", si vienen, son los puntos donde está amarrada.
// tipo: FISICA.cuerdaMano o FISICA.cuerdaSuelta
function moverCuerda(cuerda, dt, inicio, fin, tipo) {
  const F = FISICA.cuerda, p = cuerda.puntos, n = p.length, t = escena.tiempo;
  for (const q of p) {
    const vx = (q.x - q.ax) * F.roce, vy = (q.y - q.ay) * F.roce;
    q.ax = q.x; q.ay = q.y;
    q.x += vx + viento(q.x, q.y, t) * F.viento * dt * dt;
    q.y += vy + F.gravedad * tipo.peso * dt * dt;
  }
  const tramo = cuerda.largo / (n - 1);
  const amarrar = () => {
    if (inicio) { p[0].x = p[0].ax = inicio.x; p[0].y = p[0].ay = inicio.y; }
    if (fin) { p[n - 1].x = p[n - 1].ax = fin.x; p[n - 1].y = p[n - 1].ay = fin.y; }
  };
  for (let k = 0; k < tipo.vueltas; k++) {   // cada tramo vuelve a su largo, poco a poco
    amarrar();
    for (let i = 0; i < n - 1; i++) {
      const a = p[i], b = p[i + 1];
      const pa = (i === 0 && inicio) ? 0 : 1, pb = (i === n - 2 && fin) ? 0 : 1;
      if (!pa && !pb) continue;
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1e-6;
      const correccion = (dist - tramo) / dist / (pa + pb);
      a.x += dx * correccion * pa; a.y += dy * correccion * pa;
      b.x -= dx * correccion * pb; b.y -= dy * correccion * pb;
    }
  }
  amarrar();
}
function dibujarCuerda(c, cuerda) {
  const p = cuerda.puntos;
  for (let i = 0; i < p.length - 1; i++) dibujarLinea(c, p[i].x, p[i].y, p[i + 1].x, p[i + 1].y);
}
