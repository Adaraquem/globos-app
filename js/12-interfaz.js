/* GLOBOS — js/12-interfaz.js   (el orden de carga está en index.html)
   Marcador, barra, ventana, avisos, telón y pregunta del rescate. */
'use strict';

/* ---------------------------------------------------------------------------
   8. INTERFAZ
   Los paneles se escriben como texto HTML y se vuelven a pintar completos
   cada vez que algo cambia. Los botones llevan un atributo data-accion que
   dice qué función de la lista "acciones" hay que llamar.
   --------------------------------------------------------------------------- */
const ventana = $('ventana');
let vista = null;              // qué panel está abierto: { tipo, id, ... } o null
let motivoPendiente = null;    // rescate por el que se está preguntando el motivo
let temporizadorAviso = null;
let arrancado = false;
const alRefrescar = [];         // otras pantallas que también se repintan (p. ej. rachas)

function avisar(texto, ms) {
  const caja = $('aviso');
  caja.textContent = texto;
  caja.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => caja.classList.remove('visible'), ms || 3400);
}
function entero(valor, minimo, maximo, porDefecto) {
  const n = Math.round(Number(valor));
  return isFinite(n) ? limitar(n, minimo, maximo) : porDefecto;
}
function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
function zonaDeAltura(h) {
  if (h < 0.005) return 'EN LA MANO';
  if (h < 0.25) return 'CERCA';
  if (h < 0.5) return 'SE ALEJA';
  if (h < 0.75) return 'ALTO';
  if (h < 0.92) return 'MUY ALTO';
  return 'CASI EN EL ESPACIO';
}

/* --- Marcador y barra --- */
function pintarMarcador() {
  const lista = globosVisibles();
  const enMano = lista.filter((item) => item.altura < 0.005).length;
  $('m-mano').textContent = dosCifras(enMano) + '/' + dosCifras(lista.length);
  $('m-palomas').textContent = dosCifras(estado.globos.filter((g) => estaEnEscena(g) && rescateActivo(g)).length);
  const padre = escena.padreAbierto ? buscarGlobo(escena.padreAbierto) : null;
  $('m-rotulo').textContent = padre ? 'RACIMO' : 'HOY';
  $('m-fecha').textContent = padre ? padre.nombre.toUpperCase() : fechaCorta(hoy());
  pintarRetrato();
  lienzo.setAttribute('aria-label', 'Un niño ' + escena.animo + ' sostiene globos: ' + enMano + ' de ' + lista.length + ' en la mano');
}
function pintarBarra() {
  const hayActivos = estado.globos.some((g) => g.estadoGlobo === 'activo');
  const soltados = estado.globos.filter((g) => g.estadoGlobo === 'soltado').length;
  if (escena.padreAbierto) {
    $('barra').innerHTML = '<button class="boton izq" data-accion="volver">&lt; VOLVER</button>' +
      '<button class="boton principal" data-accion="nuevo">+ GLOBO</button>' +
      '<button class="boton der" data-accion="abrir-padre">RACIMO</button>';
  } else {
    $('barra').innerHTML = '<div class="izq grupo"><button id="boton-vestir" data-accion="personalizar" title="Personalizar (P)" aria-label="Personalizar: ropa, fondo y perfil">' +
      '<svg viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true"><path fill="#FF7AC8" d="M2 2h2v1h2V2h2v1h1v2H7v4H3V5H1V3h1z"/><path fill="#FFD23B" d="M3 6h4v1H3z"/></svg></button>' +
      (soltados ? '<button class="boton suave" data-accion="archivo">ARCHIVO ' + soltados + '</button>' : '') + '</div>' +
      '<button class="boton principal' + (hayActivos ? '' : ' invita') + '" data-accion="nuevo">+ NUEVO GLOBO</button>' +
      '<button class="boton suave der" data-accion="sonido">SONIDO ' + (estado.dispositivo.sonido ? 'SÍ' : 'NO') + '</button>';
  }
}
// ¿Hay algo a medio escribir en el panel? Pintarlo otra vez lo borraría.
function escribiendo() {
  if (!vista) return false;
  return vista.tipo === 'formulario' || vista.tipo === 'confirmar' || !!vista.tareaAbierta ||
    Array.from(ventana.querySelectorAll('input, textarea')).some((c) => c === document.activeElement || c.value !== c.defaultValue);
}
// ¿Cambiaste este campo desde que se pintó? Al guardar, lo que no tocaste se deja como
// esté: pudo cambiar en otro dispositivo mientras tenías el formulario abierto.
function seCambio(campo) {
  if (campo.tagName !== 'SELECT') return campo.value !== campo.defaultValue;
  return campo.selectedIndex !== Math.max(0, Array.from(campo.options).findIndex((o) => o.defaultSelected));      // si ninguna venía marcada, es la primera
}
// Llegaron cambios de otro dispositivo (o de otra pestaña) con la app abierta.
function mostrarLoQueLlego() {
  if (vista && vista.id && !buscarGlobo(vista.id)) { cerrarVentana(true); avisar('Ese globo ya no está: se quitó en otro dispositivo.'); }
  const preguntado = motivoPendiente && buscarGlobo(motivoPendiente.globoId);
  if (motivoPendiente && !(preguntado && preguntado.rescate && preguntado.estadoGlobo === 'activo')) cerrarPregunta();
  refrescar(escribiendo());
}
// Vuelve a pintar todo lo que depende de los datos
function refrescar(sinVentana) {
  const animoNuevo = animoDelNino();
  if (animoNuevo !== escena.animo) {
    escena.animo = animoNuevo;
    const retrato = $('retrato');
    retrato.classList.remove('cambio'); void retrato.offsetWidth; retrato.classList.add('cambio');
    if (arrancado) sonido.animo();
  }
  pintarMarcador();
  pintarBarra();
  $('titulo').classList.toggle('oculto', estado.globos.some((g) => g.estadoGlobo === 'activo'));
  if (vista && !sinVentana) pintarVentana();
  for (const repintar of alRefrescar) repintar();
}

/* --- Ventana --- */
function abrirVentana(nuevaVista) {
  const cuerpo = ventana.querySelector('.v-cuerpo');
  if (vista && cuerpo && nuevaVista.volverA === vista) vista.desplazamiento = cuerpo.scrollTop;      // al volver, queda donde iba
  vista = nuevaVista;
  pintarVentana(true);
  ventana.classList.add('abierta');
  sonido.abrir();
}
function cerrarVentana(enSilencio) {
  if (!vista) return;
  vista = null;
  ventana.classList.remove('abierta');
  if (!enSilencio) sonido.cerrar();
}
function pintarVentana(desdeArriba) {
  if (!vista) return;
  const cuerpo = ventana.querySelector('.v-cuerpo');
  const desplazamiento = cuerpo && !desdeArriba ? cuerpo.scrollTop : vista.desplazamiento || 0;
  const globo = vista.tipo === 'globo' || vista.tipo === 'rachas-hijos' ? buscarGlobo(vista.id) : null;
  const acentos = { formulario: '#FFD23B', archivo: '#9A9AC8', pruebas: '#FF7AC8', cuenta: '#3BD4FF', confirmar: '#FFD23B', personalizar: '#FF7AC8' };
  ventana.style.setProperty('--acento', globo ? colorLegible(globo.color) : (acentos[vista.tipo] || '#3BD4FF'));
  ventana.innerHTML = PLANTILLAS[vista.tipo](vista);
  const nuevoCuerpo = ventana.querySelector('.v-cuerpo');
  if (nuevoCuerpo) nuevoCuerpo.scrollTop = desplazamiento;
  ventana.querySelectorAll('canvas.icono-globo').forEach((lz) => {
    const c = lz.getContext('2d');
    c.clearRect(0, 0, lz.width, lz.height);
    c.drawImage(spriteGlobo(14, lz.dataset.color, lz.dataset.material, 0).lienzo, 0, 0);
  });
  if (vista.tipo === 'personalizar') pintarMuestras();
}
function cabeza(tituloHtml, iconoHtml, botonHtml) {
  return '<div class="v-cabeza">' + (iconoHtml || '') + '<h2>' + tituloHtml + '</h2>' + (botonHtml || '') +
    '<button class="boton cerrar" data-accion="cerrar" aria-label="Cerrar">X</button></div>';
}
function htmlMedidor(h) {
  const encendidos = h > 0.005 ? Math.max(1, Math.round(h * 20)) : 0;
  let html = '';
  for (let i = 0; i < 20; i++) html += i < encendidos ? '<i class="on"></i>' : '<i></i>';
  return html;
}

/* --- Entrar y salir de un racimo, con telón --- */
function conTelon(cambio) {
  const telon = $('telon');
  telon.classList.add('cerrado');
  sonido.telon();
  setTimeout(() => { cambio(); telon.classList.remove('cerrado'); }, 300);
}
function cambiarDePantalla(padreId) {
  cerrarVentana(true);
  conTelon(() => { escena.padreAbierto = padreId; escena.vis = {}; escena.seleccion = null; refrescar(); });
}
function abrirElemento(item) {
  if (item.esRacimo) cambiarDePantalla(item.globo.id);       // un racimo se abre como una pantalla propia
  else abrirVentana({ tipo: 'globo', id: item.globo.id });   // mirar no cambia nada: abrir no cuenta como tocar
}

/* --- 6.4 La pregunta del rescate --- */
function preguntarMotivo(globoId) {
  const g = buscarGlobo(globoId);
  if (!g || !g.rescate || g.rescate.motivo || g.estadoGlobo !== 'activo') return;
  motivoPendiente = { globoId: g.id, iniciadoEn: g.rescate.iniciadoEn };
  $('pregunta').innerHTML = '<p class="p-titulo">¿Por qué se te fue este globo?</p><p class="p-globo">' + escapar(g.nombre) + '</p>' +
    '<div class="p-opciones">' + Object.keys(MOTIVOS).map((clave) =>
      '<button class="boton" data-accion="motivo" data-motivo="' + clave + '">' + MOTIVOS[clave] + '</button>').join('') + '</div>' +
    '<button class="enlace" data-accion="motivo" data-motivo="">omitir</button>';
  $('pregunta').classList.add('abierta');
}
function cerrarPregunta() { motivoPendiente = null; $('pregunta').classList.remove('abierta'); }

function ejecutarSoltar(g) {
  const clave = claveVisibleDe(g), v = clave ? escena.vis[clave] : null;
  if (v && v.geo && v.item.globo.id === g.id) {
    escena.fantasmas.push({ x: v.geo.cx, y: v.geo.cy, d: v.geo.d, color: g.color, material: g.material, t0: escena.tiempo });
  }
  if (escena.padreAbierto === g.id) { escena.padreAbierto = null; escena.vis = {}; }
  soltarGlobo(g);
  cerrarVentana(true);
  cerrarPregunta();
  sonido.soltar();
  refrescar();
  avisar('Soltaste «' + g.nombre + '». Queda en el archivo, con su historial.');
}
// "despues" es el panel al que se vuelve (el archivo, el racimo), o null para cerrar
function ejecutarEliminar(g, despues) {
  const clave = claveVisibleDe(g), v = clave ? escena.vis[clave] : null;
  if (v && v.geo && v.item.globo.id === g.id) textoFlotante('PUM!', v.geo.cx, v.geo.cy, g.color);
  if (escena.padreAbierto === g.id) { escena.padreAbierto = null; escena.vis = {}; }
  eliminarGlobo(g);
  cerrarPregunta();
  if (despues) vista = despues; else cerrarVentana(true);
  sonido.toque();
  refrescar(true);
  if (vista) pintarVentana(true);
  avisar('Eliminaste «' + g.nombre + '».');
}
