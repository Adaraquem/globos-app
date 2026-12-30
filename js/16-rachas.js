/* GLOBOS — js/16-rachas.js   (el orden de carga está en index.html)
   La pantalla de RACHAS: los días que cada globo pasó en tu mano. */
'use strict';

/* ---------------------------------------------------------------------------
   9b. RACHAS
   Se abre con el botón de arriba a la derecha (o la tecla R). Cada globo
   tiene una rejilla: una columna por semana y una fila por día (lunes arriba).
   Cada casilla dice cómo terminó ese día, con el mismo idioma del cielo:
     - grande y de su color        → en la mano
     - más pequeña y más apagada   → elevado (lo lejano se ve chico y desvaído)
     - un puntito                  → no estaba (no existía o estaba soltado)
   El píxel claro en la esquina marca los días en que completaste una tarea.
   La racha es cuántos días seguidos, hasta hoy, lleva en la mano.
   La lista solo muestra los globos de primer nivel. Al tocar el calendario de
   un racimo se abre un panel con los de sus hijos, en breve.
   Los datos salen de globo.diario (ver "Bitácora" en 04-mecanica.js).
   --------------------------------------------------------------------------- */
const RACHAS_CASILLA = [12, 16];   // lado de cada casilla en píxeles: mínimo (celular) y máximo (pantalla ancha)
const RACHAS_HUECO = 2;            // separación entre casillas
const RACHAS_ANCHO_MAXIMO = 760;
const RACHAS_SEMANAS_HIJOS = 13;   // cuántas semanas se ven en el panel de los hijos (unos tres meses)
const rachas = { abierta: false, seleccion: null, sincronizando: false };

/* --- Cálculos --- */
function diaDeSemana(iso) { return (numeroDeDia(iso) + 3) % 7; }   // 0 = lunes … 6 = domingo (1970-01-01 fue jueves)
function nivelDeAltura(h) {
  if (h === null) return 5;          // no estaba
  if (h < 0.005) return 0;           // en la mano
  if (h < 0.25) return 1;
  if (h < 0.5) return 2;
  if (h < 0.75) return 3;
  return 4;
}
const cacheColoresRacha = new Map();
// El mismo tono que tendría el globo en el cielo a esa altura
function colorDeRacha(color, h) {
  const nivel = Math.round(limitar(h, 0, 1) * 10), clave = color + nivel;
  if (!cacheColoresRacha.has(clave)) cacheColoresRacha.set(clave, aCss(mezclaRgb(aRgb(color), aRgb(COLOR_CIELO_MEZCLA), (nivel / 10) * MEZCLA_MAXIMA)));
  return cacheColoresRacha.get(clave);
}
// Los globos en el orden de la pantalla: cada racimo seguido de sus hijos
function globosParaRachas() {
  const lista = [];
  for (const g of estado.globos) {
    if (g.estadoGlobo !== 'activo' || g.padreId) continue;
    lista.push({ globo: g, padre: null });
    for (const hijo of hijosActivos(g)) lista.push({ globo: hijo, padre: g });
  }
  return lista;
}
// El primer día que cuenta para un globo: cuando se infló, o su primera anotación
function primerDia(g) {
  let primero = g.creadoEn;
  for (const d in g.diario || {}) if (d < primero) primero = d;
  if (esPadre(g)) for (const hijo of hijosActivos(g)) { const p = primerDia(hijo); if (p < primero) primero = p; }
  return primero;
}
// Los globos que componen a uno (un racimo: sus hijos y, si tiene, él mismo)
function idsQueCuentan(g) {
  if (!esPadre(g)) return [g.id];
  const ids = hijosActivos(g).map((h) => h.id);
  if (tieneTareasPropias(g)) ids.push(g.id);
  return ids;
}
// Tareas completadas por globo y por día: { 'idGlobo|AAAA-MM-DD': cantidad }
function conteoDeTareas() {
  const conteo = {};
  for (const a of estado.acciones) {
    if (a.estado !== 'completada' || !a.completadaEn) continue;
    const clave = a.globoId + '|' + diaDeAccion(a);
    conteo[clave] = (conteo[clave] || 0) + 1;
  }
  return conteo;
}
function tareasDelDia(g, dia, conteo) {
  return idsQueCuentan(g).reduce((suma, id) => suma + (conteo[id + '|' + dia] || 0), 0);
}
// ¿Había una paloma en camino ese día?
function palomaEseDia(g, dia) {
  const n = numeroDeDia(dia);
  return idsQueCuentan(g).some((id) => {
    const globo = buscarGlobo(id);
    if (globo && rescateActivo(globo) && numeroDeDia(globo.rescate.iniciadoEn) <= n) return true;
    return estado.rescates.some((r) => r.globoId === id && numeroDeDia(r.iniciadoEn) <= n &&
      (r.terminado ? n <= numeroDeDia(r.fecha) : n < numeroDeDia(r.fecha)));
  });
}
// Racha actual, mejor racha y días en la mano, a partir de las alturas de cada día (hasta hoy)
function cifrasDeRacha(alturas) {
  let actual = 0, mejor = 0, enMano = 0, conGlobo = 0;
  for (const h of alturas) {
    if (h === null) { actual = 0; continue; }
    conGlobo++;
    if (h < 0.005) { actual++; enMano++; if (actual > mejor) mejor = actual; } else actual = 0;
  }
  return { actual: actual, mejor: mejor, enMano: enMano, conGlobo: conGlobo };
}
// Las cifras de un globo en toda su historia
function cifrasDe(g, dia) {
  const alturas = [];
  for (let d = primerDia(g); diasEntre(d, dia) >= 0; d = sumarDias(d, 1)) alturas.push(alturaDelDia(g, d));
  return cifrasDeRacha(alturas);
}
function textoDelDia(g, dia, conteo) {
  const partes = [DIAS_SEMANA[diaDeSemana(dia)] + ' ' + fechaCorta(dia)];
  const h = alturaDelDia(g, dia);
  if (h === null) partes.push(dia < primerDia(g) ? 'TODAVÍA NO LO INFLABAS' : 'ESTABA SOLTADO');
  else partes.push(h < 0.005 ? 'EN LA MANO' : zonaDeAltura(h) + ' (' + h.toFixed(2) + ')');
  const n = tareasDelDia(g, dia, conteo);
  if (n) partes.push(plural(n, 'TAREA', 'TAREAS'));
  if (h !== null && palomaEseDia(g, dia)) partes.push('PALOMA EN CAMINO');
  return partes.join(' · ');
}

/* --- La pantalla --- */
// Cuánto se encoge el cuadro de adentro en cada nivel de altura (n1…n4) y el puntito (n5)
function estiloDeCasilla(casilla) {
  const mitad = casilla / 2 - 1;
  let estilo = '--casilla:' + casilla + 'px;--hueco:' + RACHAS_HUECO + 'px;';
  for (let k = 1; k <= 4; k++) estilo += '--i' + k + ':' + Math.round(k * mitad / 5) + 'px;';
  return estilo + '--i5:' + mitad + 'px;';
}
function tituloRachas() {
  const colores = ['#FF4D4D', '#FFD23B', '#4DE08A', '#3BD4FF', '#B57BFF', '#FF7AC8'];
  return '<h1 class="r-titulo" aria-label="Rachas">' + 'RACHAS'.split('').map((letra, i) => '<span style="color:' + colores[i] + '">' + letra + '</span>').join('') + '</h1>';
}
// Las semanas que se dibujan, contando hacia atrás desde la de hoy, con sus meses
function crearRejilla(semanas, dia) {
  const rejilla = { semanas: semanas, desde: sumarDias(dia, -diaDeSemana(dia) - 7 * (semanas - 1)), meses: '' };
  for (let c = 0; c < semanas - 2; c++) {   // el nombre del mes va en la semana donde empieza
    for (let r = 0; r < 7; r++) {
      const d = sumarDias(rejilla.desde, c * 7 + r);
      if (d.slice(8) !== '01') continue;
      const mes = Number(d.slice(5, 7));
      rejilla.meses += '<span style="grid-column:' + (c + 1) + '">' + MESES[mes - 1] + (mes === 1 ? ' ' + d.slice(2, 4) : '') + '</span>';
    }
  }
  return rejilla;
}
function htmlRejilla(g, rejilla, conteo, dia, elegido) {
  const numHoy = numeroDeDia(dia);
  let casillas = '';
  for (let k = 0; k < rejilla.semanas * 7; k++) {
    const d = sumarDias(rejilla.desde, k);
    if (numeroDeDia(d) > numHoy) { casillas += '<i class="f"></i>'; continue; }
    const h = alturaDelDia(g, d);
    const nivel = nivelDeAltura(h);
    let clases = 'n' + nivel;
    if (nivel < 5 && tareasDelDia(g, d, conteo)) clases += ' t';
    if (d === dia) clases += ' hoy';
    if (d === elegido) clases += ' sel';
    casillas += '<i class="' + clases + '"' + (nivel < 5 ? ' style="--k:' + colorDeRacha(g.color, h) + '"' : '') + '></i>';
  }
  return '<div class="r-rejilla" data-desde="' + rejilla.desde + '" aria-hidden="true">' +
    '<div class="r-dias"><span>L</span><span></span><span>X</span><span></span><span>V</span><span></span><span>D</span></div>' +
    '<div class="r-desliza"><div class="r-meses">' + rejilla.meses + '</div><div class="r-casillas">' + casillas + '</div></div></div>';
}
function iconoDeGlobo(g) { return '<canvas class="icono-globo" width="14" height="19" data-color="' + g.color + '" data-material="' + g.material + '"></canvas>'; }
// Lo que va arriba de cada calendario: el globo, su nombre y su racha
function cabezaDeRacha(g, cifras) {
  return '<header class="r-tcabeza">' + iconoDeGlobo(g) +
    '<button class="r-nombre" data-accion="rachas-abrir-globo" data-id="' + g.id + '" title="Abrir el globo">' + escapar(g.nombre) +
    (esPadre(g) ? ' <span class="r-etiqueta">RACIMO</span>' : '') + '</button>' +
    '<div class="r-racha' + (cifras.actual ? '' : ' cero') + '"><span class="rotulo">RACHA</span><span class="valor">' + cifras.actual +
    '<small>' + (cifras.actual === 1 ? 'DÍA' : 'DÍAS') + '</small></span></div></header>';
}
function etiquetaDeRacha(g, cifras) {
  return 'aria-label="' + escapar(g.nombre) + ': racha de ' + plural(cifras.actual, 'día', 'días') + ', en la mano ' + cifras.enMano + ' de ' + plural(cifras.conGlobo, 'día', 'días') + '"';
}
function tarjetaRacha(it, rejilla, conteo, dia) {
  const g = it.globo, cifras = it.cifras, hijos = hijosActivos(g).length;
  const elegido = !hijos && rachas.seleccion && rachas.seleccion.id === g.id ? rachas.seleccion.dia : null;
  return '<article class="r-tarjeta' + (hijos ? ' racimo' : '') + '"' + (hijos ? ' data-accion="rachas-hijos"' : '') + ' style="--c:' + colorLegible(g.color) + '" data-id="' + g.id + '" ' + etiquetaDeRacha(g, cifras) + '>' +
    cabezaDeRacha(g, cifras) + htmlRejilla(g, rejilla, conteo, dia, elegido) +
    '<p class="r-cifras">EN LA MANO ' + cifras.enMano + ' DE ' + plural(cifras.conGlobo, 'DÍA', 'DÍAS') + (cifras.mejor ? ' · MEJOR RACHA ' + cifras.mejor : '') + '</p>' +
    (hijos ? '<button class="boton mini r-ver-hijos" data-accion="rachas-hijos" data-id="' + g.id + '">VER ' + (hijos === 1 ? 'SU HIJO' : 'SUS ' + hijos + ' HIJOS') + ' &gt;</button>'
      : '<p class="r-detalle' + (elegido ? '' : ' oculto') + '">' + (elegido ? textoDelDia(g, elegido, conteo) : '') + '</p>') + '</article>';
}
function leyendaRachas(hayRacimos) {
  const muestra = (clases, texto) => '<span class="r-muestra"><i class="' + clases + '" style="--k:' + colorDeRacha('#FFD23B', clases === 'n2' ? 0.3 : (clases === 'n4' ? 0.9 : 0)) + '"></i>' + texto + '</span>';
  return '<div class="r-leyenda">' + muestra('n0', 'En la mano') + muestra('n2', 'Se aleja') + muestra('n4', 'Muy alto') +
    muestra('n5', 'No estaba') + muestra('n0 t', 'Tarea hecha') + muestra('n0 hoy', 'Hoy') + '</div>' +
    '<p class="r-explica">Cada columna es una semana y cada casilla un día. Entre más lejos estuvo el globo, más pequeña y apagada se ve, como en el cielo. Toca un día para ver qué pasó.' +
    (hayRacimos ? ' Toca el calendario de un racimo para ver los de sus hijos.' : '') + '</p>';
}
function pintarRachas() {
  const caja = $('rachas');
  const dia = hoy(), lista = globosParaRachas(), conteo = conteoDeTareas();

  // Tantas semanas como quepan a lo ancho, o toda la historia si es más larga.
  // Los números son los márgenes de css/rachas.css.
  const estrecho = window.innerWidth <= 420;
  const ancho = Math.min((caja.clientWidth || window.innerWidth) - 24, RACHAS_ANCHO_MAXIMO) - (estrecho ? 20 : 24) - 18 - 3;
  // La casilla crece con la pantalla (siempre de lado par, para que el puntito quede centrado)
  const casilla = limitar(Math.floor((ancho / 30 - RACHAS_HUECO) / 2) * 2, RACHAS_CASILLA[0], RACHAS_CASILLA[1]);
  const caben = Math.max(8, Math.floor((ancho + RACHAS_HUECO) / (casilla + RACHAS_HUECO)));
  const lunesHoy = sumarDias(dia, -diaDeSemana(dia));
  let primero = dia;
  for (const it of lista) { const p = primerDia(it.globo); if (p < primero) primero = p; }
  const historia = Math.floor(diasEntre(sumarDias(primero, -diaDeSemana(primero)), lunesHoy) / 7) + 1;
  const semanas = Math.max(caben, historia);
  const rejilla = crearRejilla(semanas, dia);

  // Una tarjeta por globo de primer nivel; los hijos se ven al tocar su racimo
  for (const it of lista) it.cifras = cifrasDe(it.globo, dia);
  const arriba = lista.filter((it) => !it.padre);
  let tarjetas = '';
  for (const it of arriba) tarjetas += tarjetaRacha(it, rejilla, conteo, dia);

  // Resumen de arriba (los hijos también cuentan para las rachas)
  const enManoHoy = arriba.filter((it) => { const h = alturaDelDia(it.globo, dia); return h !== null && h < 0.005; }).length;
  let viva = null, record = null;
  for (const it of lista) {
    if (it.cifras.actual > 0 && (!viva || it.cifras.actual > viva.cifras.actual)) viva = it;
    if (it.cifras.mejor > 0 && (!record || it.cifras.mejor > record.cifras.mejor)) record = it;
  }
  const cifra = (rotulo, clase, valor, quien) => '<div class="r-cifra"><span class="rotulo ' + clase + '">' + rotulo + '</span><span class="valor">' + valor + '</span>' +
    '<span class="r-quien">' + (quien ? escapar(quien.globo.nombre) : '&nbsp;') + '</span></div>';

  let html = '<header class="r-cabeza"><button class="boton" data-accion="cerrar-rachas">&lt; VOLVER</button>' + tituloRachas() + '<span class="r-hueco"></span></header>' +
    '<div class="r-cuerpo" style="' + estiloDeCasilla(casilla) + '--semanas:' + semanas + '">' +
    '<p class="r-lema">LOS DÍAS QUE CADA GLOBO PASÓ EN TU MANO</p>';
  if (!lista.length) {
    html += '<div class="r-vacio"><p>Todavía no hay globos.</p><p class="tenue">Infla uno y aquí irá apareciendo su racha, día por día.</p></div>';
  } else {
    html += '<div class="r-resumen">' + cifra('EN MANO HOY', 'c-cian', dosCifras(enManoHoy) + '/' + dosCifras(arriba.length), null) +
      cifra('RACHA VIVA', 'c-amarillo', viva ? viva.cifras.actual : 0, viva) +
      cifra('MEJOR RACHA', 'c-rosa', record ? record.cifras.mejor : 0, record) + '</div>' + tarjetas + leyendaRachas(arriba.length < lista.length);
  }
  caja.innerHTML = html + '</div>';

  caja.querySelectorAll('canvas.icono-globo').forEach((lz) => {
    lz.getContext('2d').drawImage(spriteGlobo(14, lz.dataset.color, lz.dataset.material, 0).lienzo, 0, 0);
  });
  // Todas las rejillas arrancan mostrando la semana de hoy (a la derecha)
  rachas.sincronizando = true;
  caja.querySelectorAll('.r-desliza').forEach((d) => { d.scrollLeft = d.scrollWidth; });
  requestAnimationFrame(() => { rachas.sincronizando = false; });
}

/* --- El panel con los calendarios de los hijos de un racimo ---
   Se abre en la misma ventana que un globo. v.dia es el día elegido: se señala
   en todos los hijos a la vez, para comparar qué pasó con cada uno. */
function plantillaRachasHijos(v) {
  const g = buscarGlobo(v.id), hijos = g ? hijosActivos(g) : [];
  if (!hijos.length) return cabeza('RACHAS') + '<div class="v-cuerpo"><p class="dato tenue">Este globo ya no tiene hijos.</p></div>';
  const dia = hoy(), conteo = conteoDeTareas(), rejilla = crearRejilla(RACHAS_SEMANAS_HIJOS, dia);
  let html = cabeza('<span class="migas">RACHAS /</span>' + escapar(g.nombre), iconoDeGlobo(g)) +
    '<div class="v-cuerpo" style="' + estiloDeCasilla(RACHAS_CASILLA[0]) + '--semanas:' + rejilla.semanas + '">' +
    '<p class="dato ' + (v.dia ? 'c-amarillo' : 'tenue') + '">' + (v.dia ? textoDelDia(g, v.dia, conteo) : 'Sus hijos en los últimos tres meses. Toca un día para compararlos.') + '</p>';
  for (const hijo of hijos) {
    const cifras = cifrasDe(hijo, dia);
    html += '<article class="r-hijo" style="--c:' + colorLegible(hijo.color) + '" data-accion="rachas-dia" ' + etiquetaDeRacha(hijo, cifras) + '>' + cabezaDeRacha(hijo, cifras) +
      '<div class="r-breve">' + htmlRejilla(hijo, rejilla, conteo, dia, v.dia) +
      '<p class="r-cifras">EN LA MANO<br>' + cifras.enMano + ' DE ' + plural(cifras.conGlobo, 'DÍA', 'DÍAS') + (cifras.mejor ? '<br>MEJOR RACHA ' + cifras.mejor : '') + '</p></div>' +
      (v.dia ? '<p class="r-detalle">' + textoDelDia(hijo, v.dia, conteo) + '</p>' : '') + '</article>';
  }
  return html + '</div>';
}
PLANTILLAS['rachas-hijos'] = plantillaRachasHijos;
// El día de la casilla que se tocó; null si se tocó otra cosa o un día que no ha llegado
function diaTocado(e) {
  const celda = e.target.closest('.r-casillas > i');
  if (!celda || celda.classList.contains('f')) return null;
  return sumarDias(celda.closest('.r-rejilla').dataset.desde, Array.prototype.indexOf.call(celda.parentElement.children, celda));
}

/* --- Abrir y cerrar (con telón, como un racimo) --- */
function abrirRachas() {
  if (rachas.abierta) return;
  cerrarVentana(true);
  cerrarPregunta();
  conTelon(() => {
    rachas.abierta = true;
    rachas.seleccion = null;
    document.body.classList.add('en-rachas');
    $('rachas').classList.add('abierta');
    pintarRachas();
    const volver = $('rachas').querySelector('[data-accion="cerrar-rachas"]');
    if (volver) volver.focus({ preventScroll: true });
  });
}
function cerrarRachas(despues) {
  if (!rachas.abierta) return;
  cerrarVentana(true);
  conTelon(() => {
    rachas.abierta = false;
    document.body.classList.remove('en-rachas');
    $('rachas').classList.remove('abierta');
    $('rachas').innerHTML = '';
    if (despues) despues();
  });
}

Object.assign(acciones, {
  rachas() { if (rachas.abierta) cerrarRachas(); else abrirRachas(); },
  'cerrar-rachas'() { cerrarRachas(); },
  'rachas-abrir-globo'(el) {
    const id = el.dataset.id;
    cerrarRachas(() => { if (buscarGlobo(id)) abrirVentana({ tipo: 'globo', id: id }); });
  },
  // Tocar el calendario de un racimo; si se tocó un día, el panel abre con ese día elegido
  'rachas-hijos'(el, e) { abrirVentana({ tipo: 'rachas-hijos', id: el.dataset.id, dia: diaTocado(e) }); },
  'rachas-dia'(el, e) {
    const dia = diaTocado(e);
    if (!dia || !vista) return;
    vista.dia = vista.dia === dia ? null : dia;      // tocar otra vez lo quita
    pintarVentana();
    sonido.toque();
  },
});

// Tocar un día: se cuenta qué pasó, debajo de esa rejilla
$('rachas').addEventListener('click', (e) => {
  if (e.target.closest('[data-accion]')) return;      // los botones y los racimos tienen su propia acción
  if (vista) { cerrarVentana(); return; }             // tocar por fuera del panel lo cierra, como en el cielo
  const dia = diaTocado(e);
  if (!dia) return;
  const celda = e.target.closest('.r-casillas > i'), tarjeta = celda.closest('.r-tarjeta');
  const g = buscarGlobo(tarjeta.dataset.id);
  if (!g) return;
  const yaEstaba = rachas.seleccion && rachas.seleccion.id === g.id && rachas.seleccion.dia === dia;
  $('rachas').querySelectorAll('.r-casillas > i.sel').forEach((x) => x.classList.remove('sel'));
  $('rachas').querySelectorAll('.r-detalle').forEach((x) => x.classList.add('oculto'));
  if (yaEstaba) { rachas.seleccion = null; sonido.toque(); return; }   // tocar otra vez lo esconde
  rachas.seleccion = { id: g.id, dia: dia };
  celda.classList.add('sel');
  const detalle = tarjeta.querySelector('.r-detalle');
  detalle.textContent = textoDelDia(g, dia, conteoDeTareas());
  detalle.classList.remove('oculto');
  sonido.toque();
});
// Las rejillas se deslizan juntas, para comparar los globos en las mismas fechas
$('rachas').addEventListener('scroll', (e) => {
  if (rachas.sincronizando || !e.target.classList || !e.target.classList.contains('r-desliza')) return;
  rachas.sincronizando = true;
  $('rachas').querySelectorAll('.r-desliza').forEach((d) => { if (d !== e.target) d.scrollLeft = e.target.scrollLeft; });
  requestAnimationFrame(() => { rachas.sincronizando = false; });
}, true);

// Teclado: R abre y cierra, Esc cierra (primero el panel de los hijos). Con la pantalla abierta, el cielo no recibe teclas.
window.addEventListener('keydown', (e) => {
  const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey;
  if (rachas.abierta) {
    if (e.key === 'Escape' && vista) { cerrarVentana(); e.preventDefault(); }
    else if (e.key === 'Escape' || ((e.key === 'r' || e.key === 'R') && !escribiendo)) { cerrarRachas(); e.preventDefault(); }
    if (e.key !== 'Tab') e.stopPropagation();
    return;
  }
  if ((e.key === 'r' || e.key === 'R') && !escribiendo && !vista && !$('pregunta').classList.contains('abierta')) {
    abrirRachas();
    e.stopPropagation();
  }
}, true);

let temporizadorRachas = null;
window.addEventListener('resize', () => {
  if (!rachas.abierta) return;
  clearTimeout(temporizadorRachas);
  temporizadorRachas = setTimeout(pintarRachas, 150);
});
// Si pasa la medianoche con la pantalla abierta, se pone al día
alRefrescar.push(() => { if (rachas.abierta) pintarRachas(); });
