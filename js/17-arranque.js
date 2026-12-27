/* GLOBOS — js/17-arranque.js   (el orden de carga está en index.html)
   Arranque: carga los datos y pone a andar la escena. */
'use strict';

/* ---------------------------------------------------------------------------
   10. ARRANQUE
   --------------------------------------------------------------------------- */
function alCambiarElDia() {
  if (hoy() === estado.dispositivo.ultimoDiaVisto) return;
  recalcularTodo();
  estado.dispositivo.ultimoDiaVisto = hoy();
  guardarDispositivo();
  refrescar(escribiendo());
}
// Al volver a la app se sincroniza primero: si completaste algo en otro dispositivo, los
// globos no alcanzan a subir por un día que sí atendiste.
async function alVolver() {
  await conLimite(AlmacenSincronizado.sincronizar(), 3000).catch(() => {});
  alCambiarElDia();
}
// Otra pestaña de esta app guardó algo. Esta se pone igual, para no pisarlo con lo viejo.
let esperaPestana = null;
function alCambiarOtraPestana(e) {
  if (e.key && (!e.key.startsWith(AlmacenLocal.prefijo) || e.key === AlmacenLocal.prefijo + 'nube')) return;
  clearTimeout(esperaPestana);
  esperaPestana = setTimeout(async () => {          // guarda varias cosas seguidas: se lee al final
    if (await almacen.recibir(() => ponerEnMemoria(AlmacenLocal.leerTodo()))) mostrarLoQueLlego();
  }, 300);
}
async function arrancar() {
  await cargarEstado();

  // Se recuerdan las alturas de antes para que los globos se VEAN subir al abrir la app
  const previas = {};
  for (const g of estado.globos) if (g.estadoGlobo === 'activo' && !g.padreId) previas[g.id] = alturaDe(g);
  const diaAnterior = estado.dispositivo.ultimoDiaVisto;

  recalcularTodo();                       // aplica, una sola vez, los días que hayan pasado
  escena.alturasPrevias = previas;
  estado.dispositivo.ultimoDiaVisto = hoy();
  guardarDispositivo();

  ajustarLienzo();
  escena.animo = animoDelNino();
  refrescar();
  requestAnimationFrame(ciclo);
  setTimeout(() => $('telon').classList.remove('cerrado'), 250);

  if (estado.globos.some((g) => g.estadoGlobo === 'activo')) {
    const pasaron = diaAnterior ? diasEntre(diaAnterior, hoy()) : 0;
    setTimeout(() => {
      if (pasaron > 0) avisar(pasaron === 1 ? 'Pasó 1 día desde la última vez.' : 'Pasaron ' + pasaron + ' días desde la última vez.');
      else textoFlotante('LISTO!', escena.ancho / 2, escena.yMano - escena.dMax - 8, '#FFD23B');
    }, 800);
  }
  arrancado = true;
  revisarCuenta();                        // ¿acaba de iniciar sesión? (15b-cuenta.js)
  setInterval(alCambiarElDia, 30000);     // si la app queda abierta y pasa la medianoche
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) alVolver();
    else if (AlmacenSincronizado.pendientes()) AlmacenSincronizado.sincronizar();      // al irse, sin esperar los 2 segundos
  });
  window.addEventListener('online', () => AlmacenSincronizado.sincronizar());
  window.addEventListener('storage', alCambiarOtraPestana);
}
arrancar();
