/* GLOBOS — js/17-arranque.js   (el orden de carga está en index.html)
   Arranque: carga los datos y pone a andar la escena. */
'use strict';

/* ---------------------------------------------------------------------------
   10. ARRANQUE
   --------------------------------------------------------------------------- */
function alCambiarElDia() {
  if (hoy() === estado.ajustes.ultimoDiaVisto) return;
  recalcularTodo();
  estado.ajustes.ultimoDiaVisto = hoy();
  guardarAjustes();
  refrescar();
}
async function arrancar() {
  const guardados = await almacen.leerAjustes();
  Object.assign(estado.ajustes, guardados);
  estado.ajustes.parametros = Object.assign({}, PARAMETROS_POR_DEFECTO, guardados.parametros || {});
  const guardadosGlobos = await almacen.leerGlobos();
  const sinDiario = guardadosGlobos.filter((g) => !g.diario).map((g) => g.id);   // de antes de la bitácora
  estado.globos = guardadosGlobos.map(normalizarGlobo);
  estado.acciones = await almacen.leerAcciones();
  estado.rescates = await almacen.leerRescates();

  // Una sola vez: los días que vivieron antes de la bitácora se reconstruyen con sus tareas.
  for (const id of sinDiario) {
    const g = buscarGlobo(id);
    reconstruirDiario(g);
    almacen.guardarGlobo(g);
  }

  // Se recuerdan las alturas de antes para que los globos se VEAN subir al abrir la app
  const previas = {};
  for (const g of estado.globos) if (g.estadoGlobo === 'activo' && !g.padreId) previas[g.id] = alturaDe(g);
  const diaAnterior = estado.ajustes.ultimoDiaVisto;

  recalcularTodo();                       // aplica, una sola vez, los días que hayan pasado
  escena.alturasPrevias = previas;
  estado.ajustes.ultimoDiaVisto = hoy();
  guardarAjustes();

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
  setInterval(alCambiarElDia, 30000);     // si la app queda abierta y pasa la medianoche
  document.addEventListener('visibilitychange', () => { if (!document.hidden) alCambiarElDia(); });
}
arrancar();
