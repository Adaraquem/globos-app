/* GLOBOS — pruebas/05-historia.js
   La historia de la configuración y el rebobinado desde los hechos. */
'use strict';

// Una tarea que se hizo otro día y apenas llega (como si viniera de otro dispositivo)
function llegaTarde(globo, dia) {
  estado.acciones.push({ id: nuevoId('a'), globoId: globo.id, titulo: 'Tarde', nota: '', vence: null, estado: 'completada', completadaEn: dia + 'T17:00:00.000Z', diaLocal: dia, creadaEn: dia + 'T16:00:00.000Z', repite: null });
  rebobinarTodo();
}
// Compara dos listas y, si no son iguales, muestra solo lo que sobra y lo que falta
function mismaLista(real, esperada, que) {
  igual(real.filter((x) => !esperada.includes(x)), [], que + ', sobra');
  igual(esperada.filter((x) => !real.includes(x)), [], que + ', falta');
}
// Todo lo que importa de un globo, para comparar
function retrato() {
  const activos = estado.globos.filter(rescateActivo).map((g) => g.id + '|' + g.rescate.iniciadoEn);
  return {
    globos: estado.globos.map((g) => ({
      altura: g.altura.toFixed(9), amanecer: g.alturaAmanecer.toFixed(9), dia: g.ultimoRecalculo,
      rescate: g.rescate && [g.rescate.iniciadoEn, g.rescate.diasCumplidos.join(), g.rescate.diasRequeridos, g.rescate.terminadoEn, g.rescate.motivo],
      diario: Object.keys(g.diario).sort().map((d) => d + '=' + g.diario[d]),
    })),
    // Soltar y agarrar el mismo día deja anotado "a medias" un rescate que sigue: no cuenta.
    rescates: estado.rescates.filter((r) => !activos.includes(r.id)).map((r) => [r.id, r.fecha, r.terminado, r.motivo, r.diasRequeridos, r.alturaInicial].join(' ')).sort(),
  };
}

grupo('Historia de la configuración');
prueba('cada cambio queda con el día desde el que vale; el mismo día, solo el último', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(2); editarGlobo(g, { peso: 5 }); editarGlobo(g, { material: 'vidrio' });
  pasarDias(1); recalcularTodo();
  igual(g.versiones.map((v) => [v.desde, v.peso, v.material]), [['2026-03-01', 3, 'caucho'], ['2026-03-03', 5, 'vidrio']]);
});
prueba('soltar y recuperar quedan en la historia', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(3); soltarGlobo(g); pasarDias(4); recuperarGlobo(g);
  igual(g.versiones.map((v) => [v.desde, v.estadoGlobo]), [['2026-03-01', 'activo'], ['2026-03-04', 'soltado'], ['2026-03-08', 'activo']]);
});
prueba('editar hoy no cambia los días pasados al rebobinar', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(9);
  const diario = copiar(g.diario);
  editarGlobo(g, { material: 'vidrio', periodicidadX: 2 });
  rebobinarTodo();
  igual(g.diario, diario); cerca(g.altura, 0.4375);
  pasarDias(1); cerca(g.altura, 0.4375 + 0.5 * 0.5625, 'desde mañana manda lo nuevo');
});
prueba('cambiar las fórmulas hoy no cambia el pasado', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(9); cambiarParametros({ lambdaCaucho: 0.9 });
  rebobinarTodo();
  cerca(g.altura, 0.4375);
  pasarDias(1); cerca(g.altura, 0.4375 + 0.9 * 0.5625);
  igual(estado.ajustes.historialParametros.map((p) => [p.desde, p.lambdaCaucho]), [[DIA_CERO, 0.25], ['2026-03-10', 0.9]]);
});
prueba('sacar a un hijo de un padre soltado no le cobra los días congelados', () => {
  const p = crearGlobo({ nombre: 'P' }), h = crearGlobo({ nombre: 'H', padreId: p.id });
  pasarDias(8); soltarGlobo(p);
  pasarDias(30); editarGlobo(h, { padreId: null });
  cerca(h.altura, 0.25); igual(h.graciaDesde, hoy());
  rebobinarTodo(); cerca(h.altura, 0.25);
});

grupo('Rebobinar');
prueba('una tarea que llega tarde da lo mismo que si hubiera llegado a tiempo', () => {
  const tarde = crearGlobo({ nombre: 'A' }), aTiempo = crearGlobo({ nombre: 'B' });
  pasarDias(6); atender(aTiempo);
  pasarDias(5);
  igual(tarde.altura > aTiempo.altura, true, 'antes de llegar va más alto');
  llegaTarde(tarde, '2026-03-07');
  cerca(tarde.altura, aTiempo.altura); igual(tarde.diario, aTiempo.diario);
});
prueba('si llega tarde el comienzo de un rescate, el rescate empieza ese día y conserva su motivo', () => {
  const g = globoEnAltura(0.9);
  pasarDias(2); atender(g); fijarMotivo(g.id, '2026-03-03', 'evitacion');
  llegaTarde(g, '2026-03-02');
  igual([g.rescate.iniciadoEn, g.rescate.diasCumplidos, g.rescate.motivo], ['2026-03-02', ['2026-03-02', '2026-03-03'], 'evitacion']);
  cerca(g.altura, 0.45);
  rebobinarTodo(); igual(g.rescate.motivo, 'evitacion', 'y otra vez');
});
prueba('un motivo sin ningún rescate cerca queda en el historial como "sin rescate"', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(8); atender(g); fijarMotivo(g.id, '2026-03-09', 'olvido');
  llegaTarde(g, '2026-03-08');               // con esa, ese día no subió: no hubo nada que rescatar
  igual(g.rescate, null); cerca(g.altura, 0);
  igual(estado.rescates.map((r) => [r.motivo, r.sinRescate]), [['olvido', true]]);
});
prueba('llega tarde una tarea de antes de soltarlo: cambia la altura en que quedó congelado', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(9); soltarGlobo(g); pasarDias(5);
  llegaTarde(g, '2026-03-08');
  cerca(g.altura, 0); igual(g.ultimoRecalculo, '2026-03-10');
});
prueba('sin tope de días: tres años', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(1100);
  llegaTarde(g, '2026-03-05');
  igual(Object.keys(g.diario).length, 1101); igual(g.diario['2026-03-12'], 0);
});
const ELIMINANDO = ['eliminar', 'borrarHecha', 'borrarHecha', 'crear'];
for (const [semilla, extras] of [7, 21, 99, 1234, 5150, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11].map((s) => [s]).concat([7, 21, 99, 1234, 5150, 1, 2, 3, 4, 5].map((s) => [s, ELIMINANDO]))) {
  prueba('en una vida cualquiera no cambia nada (semilla ' + semilla + (extras ? ', eliminando' : '') + ')', () => {
    vivir(semilla, 150, (d) => {
      if (d % 5) return;
      const antes = retrato();
      // Se rebobina una copia, para que la vida siga con lo que ya tenía.
      const guardado = copiar(estado);
      rebobinarTodo();
      const despues = retrato();
      Object.assign(estado, guardado);
      antes.globos.forEach((g, i) => {
        const otro = despues.globos[i], que = hoy() + ' globo ' + i;
        for (const campo of ['altura', 'amanecer', 'dia', 'rescate']) igual(otro[campo], g[campo], que + ', ' + campo);
        mismaLista(otro.diario, g.diario, que + ', bitácora');
      });
      mismaLista(despues.rescates, antes.rescates, hoy() + ' rescates');
      igual(['acciones', 'motivos', 'rescates'].map((l) => estado[l].filter((x) => !buscarGlobo(x.globoId)).length), [0, 0, 0], 'sin dueño');
    }, extras);
  });
}
