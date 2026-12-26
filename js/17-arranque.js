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
  refrescar();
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
    if (!document.hidden) alCambiarElDia();
    AlmacenSincronizado.subir();          // al irse o al volver, sin esperar los 2 segundos
  });
}
arrancar();
