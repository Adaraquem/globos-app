/* GLOBOS — js/15b-cuenta.js   (el orden de carga está en index.html)
   El panel CUENTA: iniciar sesión, elegir con qué globos quedarse, ver si todo está al
   día, cerrar sesión. */
'use strict';

/* ---------------------------------------------------------------------------
   9b. CUENTA
   El botón de la nube (arriba) solo aparece si hay una nube configurada en
   02b-nube.js y la app no se abrió con doble clic. Si algo no se pudo sincronizar,
   lleva un "!": amarillo si se arregla solo (sin red), rojo si necesita de ti.
   --------------------------------------------------------------------------- */
let enLaNube = null;          // lo que tiene la cuenta, mientras se elige: datos como los de una copia
let cuentaOcupada = '';       // qué se está haciendo, para mostrarlo y no repetirlo
let atrasoAvisado = null;     // el día en que ya se avisó que lleva mucho sin sincronizar

// Con la sesión iniciada, las herramientas de prueba cambiarían los globos de todos tus dispositivos.
function protegidoPorLaNube() {
  if (!AlmacenSincronizado.vinculado()) return false;
  avisar('Con la sesión iniciada, esto cambiaría la nube. Ciérrala primero en CUENTA.', 5000);
  return true;
}
// Lo hecho con el reloj adelantado tiene fechas futuras: no debe llegar a la nube.
function relojAdelantado() {
  if (!estado.dispositivo.desfaseDias) return false;
  avisar('El reloj de pruebas está adelantado. Vuelve a la fecha real primero.', 5000);
  return true;
}
function textoDelProblema(error) {
  if (!error) return '';
  if (error.noPermitida) return 'Esta cuenta no está en la lista de cuentas permitidas.';
  if (error.otraCuenta) return 'La sesión abierta es de otra cuenta. Toca la nube para elegir con qué globos te quedas.';
  if (error.sinEspacio) return 'Este navegador no tiene espacio para guardar lo que llega de la nube. Libera espacio y vuelve a intentarlo.';
  if (error.sinSesion) return 'Tu sesión caducó. Inicia sesión otra vez para seguir sincronizando.';
  if (error.rechazado) return 'La nube no aceptó los cambios: ' + error.message;
  return 'No se pudo hablar con la nube. Tus cambios están a salvo en este dispositivo.';
}
function describirDatos(globos, acciones) { return plural(globos.length, 'globo', 'globos') + ' y ' + plural(acciones.length, 'tarea', 'tareas'); }

function haceCuanto(ms) {
  const minutos = Math.floor((Date.now() - ms) / 60000), horas = Math.floor(minutos / 60), dias = Math.floor(horas / 24);
  if (minutos < 1) return 'hace un momento';
  if (horas < 1) return 'hace ' + plural(minutos, 'minuto', 'minutos');
  return 'hace ' + (dias < 1 ? plural(horas, 'hora', 'horas') : plural(dias, 'día', 'días'));
}
// El "!" del botón y, si el panel está abierto, lo que dice.
function pintarCuenta() {
  const problema = AlmacenSincronizado.vinculado() ? AlmacenSincronizado.problema : null, boton = $('boton-cuenta');
  boton.classList.toggle('pendiente', !!problema);
  boton.classList.toggle('falla', !!problema && !!(problema.rechazado || problema.sinSesion || problema.otraCuenta || problema.sinEspacio));
  boton.title = problema ? textoDelProblema(problema) : 'Cuenta';
  boton.setAttribute('aria-label', 'Cuenta y sincronización' + (problema ? '. ' + textoDelProblema(problema) : ''));
  if (vista && vista.tipo === 'cuenta') pintarVentana();
}
function avisarAtraso() {
  const v = AlmacenSincronizado.vinculo();
  if (!v.cuenta || !AlmacenSincronizado.problema || !v.ultimaVez || Date.now() - v.ultimaVez < 2 * 86400000 || atrasoAvisado === hoy()) return;
  atrasoAvisado = hoy();
  avisar('Este dispositivo se sincronizó por última vez ' + haceCuanto(v.ultimaVez) + '. Tus cambios siguen a salvo aquí.', 6000);
}

function plantillaCuenta() {
  const A = AlmacenSincronizado, v = A.vinculo(), problema = textoDelProblema(A.problema);
  const parrafo = (texto, tenue) => '<p class="dato' + (tenue ? ' tenue' : '') + '">' + texto + '</p>';
  const boton = (accion, texto, clase) => '<button class="boton ' + (clase || '') + '" data-accion="' + accion + '"' + (cuentaOcupada ? ' disabled' : '') + '>' + texto + '</button>';
  let html = cabeza('CUENTA') + '<div class="v-cuerpo"><div class="bloque">';

  if (cuentaOcupada) html += parrafo(escapar(cuentaOcupada));
  else if (A.porElegir()) {
    html += parrafo('Sesión: ' + escapar(A.usuario.correo), true);
    if (enLaNube) {
      const vacia = !enLaNube.globos.length && !enLaNube.acciones.length;
      html += parrafo('Este dispositivo tiene ' + describirDatos(estado.globos, estado.acciones) + '. ' + (vacia ? 'La nube está vacía.' : 'La nube tiene ' + describirDatos(enLaNube.globos, enLaNube.acciones) + '.')) +
        parrafo(vacia ? 'Antes de subirlos se descarga una copia.' : '¿Con cuáles te quedas? No se mezclan: los otros se descargan como copia.', true) +
        '<div class="botones">' + (vacia ? '' : boton('quedarse-nube', 'LOS DE LA NUBE', 'principal')) +
        boton('quedarse-dispositivo', vacia ? 'SUBIR MIS GLOBOS' : 'LOS DE ESTE DISPOSITIVO', vacia ? 'principal' : '') + '</div>';
    } else html += parrafo(escapar(problema) || 'No se pudo leer la nube.') + '<div class="botones">' + boton('revisar-cuenta', 'INTENTAR DE NUEVO', 'principal') + '</div>';
    html += '<div class="botones">' + boton('salir-sin-elegir', 'CERRAR SESIÓN', 'suave') + '</div>';
  } else if (A.vinculado()) {
    const n = A.pendientes();
    html += parrafo(escapar(v.correo || '')) +
      parrafo((n ? 'Hay cambios de este dispositivo sin subir.' : 'Todo lo de este dispositivo está en la nube.') + (v.ultimaVez && !v.reemplazar ? ' Última sincronización: ' + haceCuanto(v.ultimaVez) + '.' : '')) +
      (problema ? parrafo(escapar(problema)) : '') +
      parrafo('Se sincroniza solo: al abrir la app, al volver a ella y después de cada cambio.', true) +
      '<div class="botones">' + (A.usuario || (A.problema && !A.problema.sinSesion) ? '' : boton('entrar', 'INICIAR SESIÓN', 'principal')) + boton('sincronizar', 'SINCRONIZAR AHORA') + boton('salir', 'CERRAR SESIÓN', 'suave') + '</div>';
  } else {
    html += parrafo('Inicia sesión para tener los mismos globos en el celular y en el computador.') +
      parrafo('Sin sesión la app funciona igual, solo en este dispositivo.', true) + (problema ? parrafo(escapar(problema)) : '') +
      '<div class="botones">' + boton('entrar', 'INICIAR SESIÓN CON GOOGLE', 'principal') + '</div>';
  }
  html += '</div>';
  if (!cuentaOcupada && !A.porElegir() && sePuedeInstalar()) {
    html += '<div class="bloque">' + parrafo('Instala GLOBOS para abrirla desde su ícono, también sin red.') + '<div class="botones">' + boton('instalar', 'INSTALAR') + '</div></div>';
  }
  return html + '</div>';
}
PLANTILLAS.cuenta = plantillaCuenta;

function ocupar(texto) { cuentaOcupada = texto; if (vista && vista.tipo === 'cuenta') pintarVentana(); }
// Hace algo que tarda, sin dejar que se lance dos veces, y muestra el error si falla.
async function conCuenta(texto, trabajo) {
  if (cuentaOcupada) return;
  ocupar(texto);
  try { await trabajo(); }
  catch (error) { AlmacenSincronizado.anotarProblema(error); }
  ocupar('');
}

// Al arrancar: si hay una sesión y este navegador todavía no eligió, se pregunta.
async function revisarCuenta() {
  if (!AlmacenSincronizado.porElegir()) {
    pintarCuenta();
    const problema = AlmacenSincronizado.problema;
    if (problema && problema.rechazado) avisar(textoDelProblema(problema), 6000);
    else setTimeout(avisarAtraso, 5000);           // después del aviso de los días que pasaron
    return;
  }
  abrirVentana({ tipo: 'cuenta' });
  await conCuenta('Mirando qué hay en la nube…', async () => {
    enLaNube = null;
    enLaNube = deLaNube(await nube.bajar(20000));
    // Un dispositivo sin nada no tiene nada que elegir.
    if (!estado.globos.length && !estado.acciones.length) { await quedarseConLaNube(); cerrarVentana(true); }
  });
}
async function quedarseConLaNube() {
  if (estado.globos.length || estado.acciones.length) exportarCopia();
  if (!(await AlmacenSincronizado.quedarseConLaNube(AlmacenSincronizado.usuario, enLaNube))) throw new Error('No se pudo guardar en este dispositivo.');
  avisar(enLaNube.globos.length ? 'Tus globos ya están en este dispositivo.' : 'Listo: lo que hagas aquí se guarda también en la nube.');
  enLaNube = null;
}
async function quedarseConElDispositivo() {
  if (enLaNube.globos.length) {
    descargarCopia(Object.assign({ app: 'globos', version: VERSION_COPIA, exportado: new Date().toISOString(), dispositivo: {} }, enLaNube, { ajustes: enLaNube.ajustes || {} }), 'globos-copia-de-la-nube-');
  } else exportarCopia();
  await almacen.terminar();
  AlmacenSincronizado.vincular(AlmacenSincronizado.usuario, true);
  enLaNube = null;
  if (await AlmacenSincronizado.sincronizar()) avisar('Tus globos ya están en la nube.');
}
async function cerrarSesion(borrarDeAqui) {
  await conCuenta('Cerrando la sesión…', async () => {
    for (let i = 0; i < 2 && (await AlmacenSincronizado.sincronizar()) && AlmacenSincronizado.pendientes(); i++);      // si algo cambió mientras se subía, otra vez
    if (borrarDeAqui && AlmacenSincronizado.pendientes()) {
      avisar('Hay cambios sin subir: no se borró nada ni se cerró la sesión.', 6000);
      return;
    }
    await nube.salir();
    AlmacenSincronizado.desvincular();
    if (borrarDeAqui) await almacen.borrarTodo();
    location.reload();
  });
}

Object.assign(acciones, {
  cuenta() { abrirVentana({ tipo: 'cuenta' }); },
  'revisar-cuenta'() { revisarCuenta(); },
  entrar() {
    if (!relojAdelantado()) conCuenta('Abriendo Google…', () => nube.entrar());
  },
  'quedarse-nube'() { if (!relojAdelantado()) conCuenta('Trayendo los globos de la nube…', quedarseConLaNube); },
  'quedarse-dispositivo'() { if (!relojAdelantado()) conCuenta('Subiendo tus globos…', quedarseConElDispositivo); },
  sincronizar() { conCuenta('Sincronizando…', () => AlmacenSincronizado.sincronizar()); },
  'salir-sin-elegir'() { conCuenta('Cerrando la sesión…', async () => { await nube.salir(); location.reload(); }); },
  salir() { abrirVentana({ tipo: 'salir', volverA: { tipo: 'cuenta' } }); },
  'salir-conservar'() { abrirVentana({ tipo: 'cuenta' }); cerrarSesion(false); },
  'salir-borrar'() { abrirVentana({ tipo: 'cuenta' }); cerrarSesion(true); },
});
PLANTILLAS.salir = () => cabeza('CERRAR SESIÓN') + '<div class="v-cuerpo"><div class="bloque">' +
  '<p class="dato">Tus globos siguen en la nube. ¿Qué hacemos con los de este dispositivo?</p>' +
  '<div class="botones"><button class="boton principal" data-accion="salir-conservar">DEJARLOS AQUÍ</button>' +
  '<button class="boton" data-accion="salir-borrar">BORRARLOS DE AQUÍ</button>' +
  '<button class="boton suave" data-accion="cerrar">CANCELAR</button></div></div></div>';

$('boton-cuenta').classList.toggle('oculto', !nube.disponible());
$('titulo-cuenta').classList.toggle('oculto', !nube.disponible());

alLlegarCambios = mostrarLoQueLlego;
AlmacenSincronizado.alTerminar = () => { pintarCuenta(); if (arrancado) avisarAtraso(); };
