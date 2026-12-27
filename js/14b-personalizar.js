/* GLOBOS — js/14b-personalizar.js   (el orden de carga está en index.html)
   El panel PERSONALIZAR: ropa, fondo y foto de perfil. */
'use strict';

/* ---------------------------------------------------------------------------
   8b. PERSONALIZAR
   Se abre tocando la foto de arriba a la izquierda, al muñeco, el botón de la
   camiseta o la tecla P. Todo lo que se ve aquí sale de los catálogos (08b-ropa.js,
   07-fondo.js, 07b-lugares.js y ICONOS_PERFIL en 09-nino.js): para agregar algo no
   hay que tocar este archivo. Cada cambio se guarda al instante, en este dispositivo.
   --------------------------------------------------------------------------- */
const PESTANAS = [['ropa', 'Ropa'], ['fondo', 'Fondo'], ['perfil', 'Perfil']];
const COLORES_PERFIL = ['#171748', '#07071A', '#46247A', '#B02F6B', '#C2456F', '#F47B55', '#FFD23B', '#2B7A4B', '#19B8A6', '#4BA3EC', '#8A8AA3', '#F2F0FF'];

// Una opción con su dibujo. "muestra" dice qué pintar en el lienzo (ver pintarMuestras).
function htmlOpcion(accion, valor, nombre, muestra, elegida, clase) {
  return '<button type="button" class="opcion ' + (clase || '') + (elegida ? ' elegido' : '') + '" data-accion="' + accion + '" data-valor="' + escapar(valor) + '" aria-pressed="' + !!elegida + '">' +
    '<canvas data-muestra="' + escapar(muestra) + '"></canvas><span>' + escapar(nombre) + '</span></button>';
}
function htmlFichas(lista, accion, actual, clase) {
  return '<div class="fichas ' + clase + '">' + lista.map((x) =>
    '<button type="button" class="ficha' + (x[0] === actual ? ' elegido' : '') + '" data-accion="' + accion + '" data-valor="' + x[0] + '" aria-pressed="' + (x[0] === actual) + '">' + x[1] + '</button>').join('') + '</div>';
}
const mismaRopa = (a, b) => PARTES.every((p) => (a.prendas[p.id] || null) === (b.prendas[p.id] || null) && (a.tintes[p.id] || '') === (b.tintes[p.id] || ''));

function pestanaRopa(v, a) {
  const secciones = [['conjuntos', 'Conjuntos']].concat(PARTES.map((p) => [p.id, p.nombre]), [['cuerpo', 'Piel y pelo']]);
  let html = htmlFichas(secciones, 'ver-parte', v.parte, 'partes');
  if (v.parte === 'conjuntos') {
    return html + '<div class="opciones">' + CONJUNTOS.map((c) => htmlOpcion('poner-conjunto', c.id, c.nombre, 'conjunto:' + c.id, mismaRopa(vestirConjunto(c), a))).join('') + '</div>' +
      '<div class="botones"><button type="button" class="boton" data-accion="sorprender">SORPRÉNDEME</button></div>' +
      '<p class="dato tenue">Un conjunto cambia toda la ropa. Después puedes cambiar cada pieza por separado.</p>';
  }
  if (v.parte === 'cuerpo') {
    return html + '<span class="rotulo-campo">Piel</span><div class="opciones">' + PIELES.map((p) => htmlOpcion('poner-piel', p.id, p.nombre, 'piel:' + p.id, p.id === a.piel)).join('') + '</div>' +
      '<span class="rotulo-campo">Peinado</span><div class="opciones">' + PEINADOS.map((p) => htmlOpcion('poner-pelo', p.id, p.nombre, 'pelo:' + p.id, p.id === a.pelo)).join('') + '</div>' +
      '<span class="rotulo-campo">Color del pelo</span>' + htmlPaleta(a.colorPelo, 'poner-color-pelo', COLORES_PELO);
  }
  const parte = PARTES.find((p) => p.id === v.parte), puesta = prendaDe(parte.id, a.prendas[parte.id]);
  html += '<div class="opciones">' + (parte.vacio ? htmlOpcion('poner-prenda', '', parte.vacio, 'prenda:' + parte.id + ':', !puesta) : '') +
    ROPA[parte.id].map((p) => htmlOpcion('poner-prenda', p.id, p.nombre, 'prenda:' + parte.id + ':' + p.id, puesta === p)).join('') + '</div>';
  if (puesta && puesta.tinte) {
    const letra = Object.keys(puesta.tinte).find((l) => puesta.tinte[l] === 0);
    html += '<span class="rotulo-campo">Color: ' + escapar(puesta.nombre) + '</span>' + htmlPaleta(a.tintes[parte.id] || puesta.colores[letra], 'poner-tinte', PALETA_GLOBOS) +
      (a.tintes[parte.id] ? '<button type="button" class="enlace" data-accion="quitar-tinte">volver a su color original</button>' : '');
  }
  return html;
}
function pestanaFondo(v, a) {
  const hora = horaDelFondo();
  return '<div class="bloque"><h3>LUGAR</h3><div class="opciones anchas">' + Object.keys(LUGARES).map((id) => htmlOpcion('poner-lugar', id, LUGARES[id].nombre, 'fondo:' + id + ':' + hora, id === a.lugar)).join('') + '</div></div>' +
    '<div class="bloque"><h3>HORA</h3><div class="opciones anchas">' + Object.keys(HORAS).map((id) => htmlOpcion('poner-hora', id, HORAS[id].nombre, 'fondo:' + a.lugar + ':' + id, id === a.hora)).join('') +
    '</div><div class="botones"><button type="button" class="boton' + (a.hora === 'auto' ? ' marcado' : '') + '" data-accion="poner-hora" data-valor="auto" aria-pressed="' + (a.hora === 'auto') + '">SEGÚN EL RELOJ</button></div>' +
    '<p class="dato tenue">Según el reloj: de día hasta las 5 p. m., atardecer hasta las 7 y después de noche.</p></div>';
}
function pestanaPerfil(v, a) {
  const p = a.perfil;
  let html = '<div class="bloque"><h3>FOTO DE PERFIL</h3><div class="opciones">' + htmlOpcion('poner-perfil', 'muneco', 'El muñeco', 'perfil:muneco', p.tipo === 'muneco', 'cuadrada') +
    (p.imagen ? htmlOpcion('poner-perfil', 'foto', 'Tu foto', 'perfil:foto', p.tipo === 'foto', 'cuadrada') : '') +
    Object.keys(ICONOS_PERFIL).map((id) => htmlOpcion('poner-perfil', 'icono:' + id, ICONOS_PERFIL[id].nombre, 'perfil:icono:' + id, p.tipo === 'icono' && p.icono === id, 'cuadrada')).join('') + '</div>' +
    '<div class="botones"><button type="button" class="boton principal" data-accion="subir-foto">' + (p.imagen ? 'CAMBIAR FOTO' : 'SUBIR UNA FOTO') + '</button>' +
    (p.imagen ? '<button type="button" class="boton suave" data-accion="quitar-foto">QUITAR FOTO</button>' : '') + '</div>';
  if (p.tipo === 'foto') html += '<div class="botones"><button type="button" class="boton' + (p.pixelada ? ' marcado' : '') + '" data-accion="pixelar" aria-pressed="' + p.pixelada + '">PIXELADA: ' + (p.pixelada ? 'SÍ' : 'NO') + '</button></div>';
  html += '<p class="dato tenue">La foto se queda en este dispositivo: no se sube a la nube. Sí va en las copias que exportes.</p></div>';
  if (p.tipo !== 'foto') html += '<div class="bloque"><h3>COLOR DE FONDO</h3>' + htmlPaleta(p.fondo, 'poner-fondo-perfil', COLORES_PERFIL) + '</div>';
  if (p.tipo !== 'muneco') html += '<p class="dato tenue">El color del marco dice cómo está el muñeco: verde, contento; gris, neutro; amarillo, preocupado; azul, triste.</p>';
  return html;
}
function plantillaPersonalizar(v) {
  const a = apariencia(), contenido = { ropa: pestanaRopa, fondo: pestanaFondo, perfil: pestanaPerfil };
  return cabeza('PERSONALIZAR') + '<div class="vitrina">' + (v.pestana === 'ropa' ? '<canvas data-muestra="actual" role="img" aria-label="Así se ve tu muñeco"></canvas>' : '') +
    htmlFichas(PESTANAS, 'ver-pestana', v.pestana, 'pestanas') + '</div><div class="v-cuerpo personalizar">' + contenido[v.pestana](v, a) + '</div>';
}
PLANTILLAS.personalizar = plantillaPersonalizar;

/* --- Pintar las muestras --- */
const miniaturas = new Map();
function miniaturaDeFondo(lugar, hora) {
  const clave = lugar + ':' + hora;
  if (!miniaturas.has(clave)) {
    const W = 116, H = 76, ySuelo = 66;
    usarColores(lugar, hora);
    const lz = pintarCielo(W, H, ySuelo, HORAS[hora].astro), paisaje = lienzoNuevo(W, H), c = paisaje.getContext('2d');
    const datos = LUGARES[lugar].pintar(c, W, H, ySuelo, hora) || {};
    for (const n of datos.neones || []) dibujarSprite(c, n.letrero.dibujo, n.letrero.colores, n.x + 2, n.y + 2, false);
    lz.getContext('2d').drawImage(paisaje, 0, 0);
    miniaturas.set(clave, lz);
    usarColores(apariencia().lugar, horaDelFondo());      // la escena sigue con los suyos
  }
  return miniaturas.get(clave);
}
function pintarMuestras() {
  const a = apariencia();
  ventana.querySelectorAll('canvas[data-muestra]').forEach((lz) => {
    const [tipo, x, y] = lz.dataset.muestra.split(':');
    if (tipo === 'fondo') {
      const mini = miniaturaDeFondo(x, y);
      lz.width = mini.width; lz.height = mini.height;
      lz.getContext('2d').drawImage(mini, 0, 0);
      return;
    }
    if (tipo === 'perfil') { pintarPerfil(lz, Object.assign({}, a.perfil, { tipo: x, icono: y || a.perfil.icono }), escena.animo); return; }
    let como = a;
    if (tipo === 'conjunto') como = Object.assign({}, a, vestirConjunto(CONJUNTOS.find((k) => k.id === x)));
    else if (tipo === 'piel') como = Object.assign({}, a, { piel: x });
    else if (tipo === 'pelo') como = Object.assign({}, a, { pelo: x, prendas: Object.assign({}, a.prendas, { cabeza: null }) });
    else if (tipo === 'prenda') como = Object.assign({}, a, { prendas: Object.assign({}, a.prendas, { [x]: y || null }) });
    lz.width = NINO_ANCHO + NINO_MARGEN.x * 2; lz.height = NINO_ALTO + NINO_MARGEN.y + 1;
    dibujarNino(lz.getContext('2d'), NINO_MARGEN.x, NINO_MARGEN.y, tipo === 'actual' ? escena.animo : 'contento', 0.5, como);
  });
}
// Guarda un cambio y repinta el panel y el retrato, sin perder el foco del teclado
function aplicarApariencia(cambios) {
  const foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset : {};
  const accion = foco.accion, valor = foco.valor;
  cambiarApariencia(cambios);
  revisarFondo();
  pintarRetrato();
  if (!vista || vista.tipo !== 'personalizar') return;
  pintarVentana();
  const mismo = accion && Array.from(ventana.querySelectorAll('[data-accion="' + accion + '"]')).find((b) => b.dataset.valor === valor);
  if (mismo) mismo.focus({ preventScroll: true });
}
// Mientras se arrastra el selector "Otro color…" no se repinta el panel (lo cerraría): solo lo que cambia
function aplicarColor(el, color, cambios) {
  if (!color) { sonido.toque(); aplicarApariencia(cambios); return; }
  cambiarApariencia(cambios);
  pintarRetrato();
  marcarColor(el.closest('[data-paleta]'), color);
  pintarMuestras();
}

/* --- Lo que hace cada botón --- */
const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];
Object.assign(acciones, {
  personalizar(el) {
    if (vista && vista.tipo === 'personalizar') { cerrarVentana(); return; }
    abrirVentana({ tipo: 'personalizar', pestana: (el && el.dataset.pestana) || 'ropa', parte: 'conjuntos' });
  },
  'ver-pestana'(el) { vista.pestana = el.dataset.valor; sonido.toque(); pintarVentana(true); },
  'ver-parte'(el) { vista.parte = el.dataset.valor; sonido.toque(); pintarVentana(true); },

  'poner-conjunto'(el) { sonido.moneda(); aplicarApariencia(vestirConjunto(CONJUNTOS.find((c) => c.id === el.dataset.valor))); },
  'poner-prenda'(el) {
    const a = apariencia(), tintes = Object.assign({}, a.tintes);
    delete tintes[vista.parte];             // la prenda nueva llega con su propio color
    sonido.toque();
    aplicarApariencia({ prendas: Object.assign({}, a.prendas, { [vista.parte]: el.dataset.valor || null }), tintes: tintes });
  },
  'poner-tinte'(el, e, color) { aplicarColor(el, color, { tintes: Object.assign({}, apariencia().tintes, { [vista.parte]: color || el.dataset.valor }) }); },
  'quitar-tinte'() {
    const tintes = Object.assign({}, apariencia().tintes);
    delete tintes[vista.parte];
    sonido.toque(); aplicarApariencia({ tintes: tintes });
  },
  'poner-piel'(el) { sonido.toque(); aplicarApariencia({ piel: el.dataset.valor }); },
  'poner-pelo'(el) { sonido.toque(); aplicarApariencia({ pelo: el.dataset.valor }); },
  'poner-color-pelo'(el, e, color) { aplicarColor(el, color, { colorPelo: color || el.dataset.valor }); },
  // Una pinta al azar: cada parte, una prenda cualquiera, y a veces de otro color
  sorprender() {
    const prendas = {}, tintes = {};
    for (const p of PARTES) {
      const prenda = p.vacio && Math.random() < 0.4 ? null : alAzar(ROPA[p.id]);
      prendas[p.id] = prenda && prenda.id;
      if (prenda && prenda.tinte && Math.random() < 0.7) tintes[p.id] = alAzar(alAzar(PALETA_AMPLIA.slice(1, 5)));
    }
    sonido.fanfarria(); aplicarApariencia({ prendas: prendas, tintes: tintes });
  },

  'poner-lugar'(el) { sonido.toque(); aplicarApariencia({ lugar: el.dataset.valor }); },
  'poner-hora'(el) { sonido.toque(); aplicarApariencia({ hora: el.dataset.valor }); },

  'poner-perfil'(el) {
    const [tipo, icono] = el.dataset.valor.split(':');
    sonido.toque(); aplicarApariencia({ perfil: Object.assign({}, apariencia().perfil, { tipo: tipo }, icono ? { icono: icono } : null) });
  },
  'poner-fondo-perfil'(el, e, color) { aplicarColor(el, color, { perfil: Object.assign({}, apariencia().perfil, { fondo: color || el.dataset.valor }) }); },
  pixelar() { const p = apariencia().perfil; sonido.toque(); aplicarApariencia({ perfil: Object.assign({}, p, { pixelada: !p.pixelada }) }); },
  'subir-foto'() { $('archivo-foto').click(); },
  'quitar-foto'() { sonido.toque(); aplicarApariencia({ perfil: Object.assign({}, apariencia().perfil, { tipo: 'muneco', imagen: null }) }); },
});

/* --- La foto: se recorta cuadrada desde el centro y se guarda pequeña --- */
async function usarFoto(archivo) {
  try {
    const imagen = await createImageBitmap(archivo), lado = Math.min(imagen.width, imagen.height);
    const lz = lienzoNuevo(FOTO_PERFIL, FOTO_PERFIL), c = lz.getContext('2d');
    c.fillStyle = apariencia().perfil.fondo; c.fillRect(0, 0, FOTO_PERFIL, FOTO_PERFIL);      // por si es transparente
    c.imageSmoothingQuality = 'high';
    c.drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 0, 0, FOTO_PERFIL, FOTO_PERFIL);
    aplicarApariencia({ perfil: Object.assign({}, apariencia().perfil, { tipo: 'foto', imagen: lz.toDataURL('image/jpeg', 0.86) }) });
    sonido.moneda();
  } catch (error) {
    console.warn('No se pudo leer la foto:', error);
    avisar('No se pudo leer esa imagen. Prueba con una JPG o PNG.');
  }
}
$('archivo-foto').addEventListener('change', (e) => {
  const archivo = e.target.files[0];
  e.target.value = '';                    // para poder elegir la misma otra vez
  if (archivo) usarFoto(archivo);
});

// ¿Tocaste al muñeco?
function tocaAlMuneco(xPantalla, yPantalla) {
  const x = xPantalla / escena.escala - escena.xNino, y = yPantalla / escena.escala - escena.yNino;
  return x >= -1 && x <= NINO_ANCHO && y >= 3 && y <= NINO_ALTO;
}

alRefrescar.push(revisarFondo);           // pudo cambiar en otra pestaña
setInterval(revisarFondo, 30000);         // con "según el reloj", el cielo cambia solo
