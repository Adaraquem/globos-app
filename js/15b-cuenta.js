/* GLOBOS — js/15b-cuenta.js   (el orden de carga está en index.html)
   El panel CUENTA: iniciar sesión, elegir con qué globos quedarse, cerrar sesión. */
'use strict';

/* ---------------------------------------------------------------------------
   9b. CUENTA
   El botón de la nube (arriba) solo aparece si hay una nube configurada en
   02b-nube.js y la app no se abrió con doble clic.
   --------------------------------------------------------------------------- */
let enLaNube = null;          // lo que tiene la cuenta, mientras se elige: datos como los de una copia
let cuentaOcupada = '';       // qué se está haciendo, para mostrarlo y no repetirlo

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
  if (error.rechazado) return 'La nube no aceptó los cambios: ' + error.message;
  return 'No se pudo hablar con la nube. Tus cambios están a salvo en este dispositivo.';
}
function describirDatos(globos, acciones) { return plural(globos.length, 'globo', 'globos') + ' y ' + plural(acciones.length, 'tarea', 'tareas'); }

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
      parrafo(n ? 'Hay cambios de este dispositivo sin subir.' : 'Todo lo de este dispositivo está en la nube.') +
      (problema ? parrafo(escapar(problema)) : '') +
      (A.usuario ? '' : parrafo('No hay sesión abierta. Si tienes red, inicia sesión otra vez.', true)) +
      parrafo('Los cambios de tus otros dispositivos llegan al abrir la app.', true) +
      '<div class="botones">' + (A.usuario ? '' : boton('entrar', 'INICIAR SESIÓN', 'principal')) + boton('sincronizar', 'SINCRONIZAR AHORA') + boton('salir', 'CERRAR SESIÓN', 'suave') + '</div>';
  } else {
    html += parrafo('Inicia sesión para tener los mismos globos en el celular y en el computador.') +
      parrafo('Sin sesión la app funciona igual, solo en este dispositivo.', true) + (problema ? parrafo(escapar(problema)) : '') +
      '<div class="botones">' + boton('entrar', 'INICIAR SESIÓN CON GOOGLE', 'principal') + '</div>';
  }
  return html + '</div></div>';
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
    const problema = AlmacenSincronizado.problema;
    if (problema && problema.rechazado) avisar(textoDelProblema(problema), 6000);
    return;
  }
  abrirVentana({ tipo: 'cuenta' });
  await conCuenta('Mirando qué hay en la nube…', async () => {
    enLaNube = null;
    enLaNube = deLaNube(await nube.bajar(20000));
    // Un dispositivo sin nada no tiene nada que elegir.
    if (!estado.globos.length && !estado.acciones.length) await quedarseConLaNube();
  });
}
async function quedarseConLaNube() {
  if (estado.globos.length) exportarCopia();
  await almacen.terminar();
  await AlmacenSincronizado.reemplazarLocal(enLaNube);
  AlmacenSincronizado.vincular(AlmacenSincronizado.usuario, false);
  if (!enLaNube.ajustes) AlmacenSincronizado.anotar(['ajustes/']);      // una cuenta recién estrenada
  location.reload();
}
async function quedarseConElDispositivo() {
  if (enLaNube.globos.length) {
    descargarCopia(Object.assign({ app: 'globos', version: VERSION_COPIA, exportado: new Date().toISOString(), dispositivo: {} }, enLaNube, { ajustes: enLaNube.ajustes || {} }), 'globos-copia-de-la-nube-');
  } else exportarCopia();
  await almacen.terminar();
  AlmacenSincronizado.vincular(AlmacenSincronizado.usuario, true);
  if (await AlmacenSincronizado.subir()) { enLaNube = null; avisar('Tus globos ya están en la nube.'); }
}
async function cerrarSesion(borrarDeAqui) {
  await conCuenta('Cerrando la sesión…', async () => {
    await almacen.terminar();
    if (!(await AlmacenSincronizado.subir()) && borrarDeAqui) {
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
  'quedarse-nube'() { conCuenta('Trayendo los globos de la nube…', quedarseConLaNube); },
  'quedarse-dispositivo'() { if (!relojAdelantado()) conCuenta('Subiendo tus globos…', quedarseConElDispositivo); },
  sincronizar() {
    conCuenta('Sincronizando…', async () => {
      await almacen.terminar();
      if (await AlmacenSincronizado.subir()) location.reload();        // al abrir se baja todo
    });
  },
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
