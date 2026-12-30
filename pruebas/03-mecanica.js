/* GLOBOS — pruebas/03-mecanica.js
   Fija cómo se comporta la mecánica. Los números salen del código de antes de la
   fase 1 del backend: si uno cambia, cambió el juego. */
'use strict';

grupo('Subida');
prueba('un globo no sube durante su gracia y después sube con h + λ(1 − h)', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(7); cerca(g.altura, 0, 'día 7');
  pasarDias(1); cerca(g.altura, 0.25, 'día 8');
  pasarDias(1); cerca(g.altura, 0.4375, 'día 9');
});
prueba('el vidrio sube el doble de rápido', () => {
  const g = crearGlobo({ nombre: 'A', material: 'vidrio' });
  pasarDias(8); cerca(g.altura, 0.5);
});
prueba('abrir después de diez días da lo mismo que abrir cada día', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(10); recalcularTodo(); recalcularTodo();
  cerca(g.altura, 1 - Math.pow(0.75, 3));
  igual(Object.keys(g.diario).length, 11, 'días anotados');
});
prueba('si se cumple el ritmo, no sube', () => {
  const g = crearGlobo({ nombre: 'A', periodicidadX: 3 });
  for (let i = 0; i < 12; i++) { if (i % 3 === 0) atender(g); pasarDias(1); }
  cerca(g.altura, 0);
});

grupo('Rescate');
prueba('sale la paloma, baja un tramo por día distinto y termina en la mano', () => {
  const g = globoEnAltura(0.9);
  const primero = atender(g).resultado;
  igual([primero.salioPaloma, primero.avanzo, primero.termino], [true, true, false]);
  igual(g.rescate.diasRequeridos, 4);
  cerca(g.altura, 0.9 - 0.9 / 4);
  atender(g); cerca(g.altura, 0.9 - 0.9 / 4, 'dos tareas el mismo día cuentan una vez');
  pasarDias(1); atender(g);
  pasarDias(1); atender(g);
  pasarDias(1);
  igual(atender(g).resultado.termino, true);
  cerca(g.altura, 0);
  igual(estado.rescates.length, 1);
  igual([estado.rescates[0].terminado, estado.rescates[0].iniciadoEn, estado.rescates[0].fecha], [true, '2026-03-01', '2026-03-04']);
  pasarDias(1); igual(g.rescate, null, 'al otro día se cierra');
});
prueba('desmarcar deshace el efecto y borra el rescate terminado hoy', () => {
  const g = globoEnAltura(0.1);
  const a = atender(g).accion;
  cerca(g.altura, 0); igual(estado.rescates.length, 1);
  descompletarAccion(a);
  cerca(g.altura, 0.1); igual(g.rescate, null); igual(estado.rescates.length, 0);
});
prueba('un rescate abandonado queda a medias y no pierde lo bajado (ese día solo sube lo normal)', () => {
  const g = globoEnAltura(0.9, { periodicidadX: 30 });
  atender(g);
  const bajo = g.altura;
  pasarDias(31);
  igual(g.rescate, null); cerca(g.altura, bajo + 0.25 * (1 - bajo));
  igual([estado.rescates.length, estado.rescates[0].terminado], [1, false]);
});
prueba('el motivo se conserva hasta el historial', () => {
  const g = globoEnAltura(0.4);
  atender(g); fijarMotivo(g.id, '2026-03-01', 'olvido');
  igual(g.rescate.motivo, 'olvido');
  pasarDias(1); atender(g);
  igual(estado.rescates.map((r) => [r.motivo, r.terminado]), [['olvido', true]]);
});

grupo('Racimos');
prueba('la altura del padre sale de sus hijos (CES)', () => {
  const p = crearGlobo({ nombre: 'P', compensacion: 100 });
  globoEnAltura(0.8, { nombre: 'H1', padreId: p.id, peso: 1 });
  globoEnAltura(0.2, { nombre: 'H2', padreId: p.id, peso: 3 });
  cerca(alturaDe(p), 0.35, 'compensación total: promedio ponderado');
  p.compensacion = 0;
  if (Math.abs(alturaDe(p) - 0.7622) > 0.0001) throw new Error('sin compensación salió ' + alturaDe(p));
});
prueba('un padre no sube por su cuenta; al quedarse sin hijos arranca con gracia', () => {
  const p = crearGlobo({ nombre: 'P' }), h = crearGlobo({ nombre: 'H', padreId: p.id });
  pasarDias(20); cerca(p.altura, 0);
  soltarGlobo(h);
  igual(p.graciaDesde, '2026-03-21');
  pasarDias(7); cerca(p.altura, 0);
  pasarDias(1); cerca(p.altura, 0.25);
});

grupo('Soltar y recuperar');
prueba('soltado queda congelado; al volver retoma desde hoy, con gracia', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(8); soltarGlobo(g);
  pasarDias(30); cerca(g.altura, 0.25);
  recuperarGlobo(g);
  pasarDias(7); cerca(g.altura, 0.25);
  pasarDias(1); cerca(g.altura, 0.4375);
  igual(Object.keys(g.diario).length, 9 + 9, 'los días soltado no se anotan');
});
prueba('soltar y recuperar el mismo día no cuenta dos veces la tarea de hoy', () => {
  const g = globoEnAltura(0.9);
  atender(g);
  soltarGlobo(g); recuperarGlobo(g);
  cerca(g.altura, 0.675); igual(g.rescate.diasCumplidos, ['2026-03-01']);
});
prueba('los hijos se congelan y vuelven con su padre', () => {
  const p = crearGlobo({ nombre: 'P' }), h = crearGlobo({ nombre: 'H', padreId: p.id });
  pasarDias(8); soltarGlobo(p);
  pasarDias(10); cerca(h.altura, 0.25);
  recuperarGlobo(p);
  igual(h.graciaDesde, '2026-03-19');
  pasarDias(8); cerca(h.altura, 0.4375);
});

grupo('Eliminar');
prueba('un globo eliminado se va con todo lo suyo, y solo lo suyo', async () => {
  const g = globoEnAltura(0.9, { nombre: 'A' }), otro = crearGlobo({ nombre: 'B' });
  atender(g); fijarMotivo(g.id, hoy(), 'olvido'); pasarDias(1); atender(g); crearAccion(g, 'Pendiente'); atender(otro, 'De B');
  soltarGlobo(g);
  eliminarGlobo(g);
  igual([estado.globos.map((x) => x.nombre), estado.acciones.map((a) => a.titulo), estado.motivos, estado.rescates], [['B'], ['De B'], [], []]);
  await almacen.terminar();
  const quedan = AlmacenLocal.leerTodo();
  igual([quedan.globos, quedan.calculos, quedan.acciones].map((l) => l.length).concat(quedan.motivos.length, quedan.rescates.length), [1, 1, 1, 0, 0], 'en el disco');
});
prueba('lo que esperaba turno para guardarse no revive al globo eliminado', async () => {
  const g = crearGlobo({ nombre: 'A' });
  atender(g); eliminarGlobo(g);                     // todo antes de que la cola escriba nada
  await almacen.terminar();
  const quedan = AlmacenLocal.leerTodo();
  igual([quedan.globos, quedan.calculos, quedan.acciones], [[], [], []]);
});
prueba('al eliminar un racimo, sus globos quedan en el cielo con la altura que tenían', () => {
  const p = crearGlobo({ nombre: 'P' }), h = globoEnAltura(0.4, { nombre: 'H', padreId: p.id });
  atender(h, 'Una');
  const altura = h.altura;
  eliminarGlobo(p);
  igual([h.padreId, estaEnEscena(h), estado.acciones.length], [null, true, 1]); cerca(h.altura, altura);
});
prueba('al eliminar un racimo soltado, los globos que se congelaron con él vuelven con gracia', () => {
  const p = crearGlobo({ nombre: 'P' }), h = crearGlobo({ nombre: 'H', padreId: p.id });
  pasarDias(8); soltarGlobo(p); pasarDias(10);
  eliminarGlobo(p);
  igual([estaEnEscena(h), h.graciaDesde], [true, '2026-03-19']); cerca(h.altura, 0.25);
});
prueba('al eliminar el último hijo, el padre vuelve a tener altura propia, con gracia', () => {
  const p = crearGlobo({ nombre: 'P' }), h = crearGlobo({ nombre: 'H', padreId: p.id });
  pasarDias(20); eliminarGlobo(h);
  igual([esPadre(p), p.graciaDesde], [false, '2026-03-21']); cerca(p.altura, 0);
});
prueba('eliminar una tarea pendiente no cambia nada más', () => {
  const g = globoEnAltura(0.5); atender(g);
  const antes = foto(), a = crearAccion(g, 'Error');
  quitarAccion(a);
  igual([foto(), estado.acciones.length], [antes, 1]);
});
prueba('eliminar una tarea completada otro día: la altura queda como si nunca se hubiera hecho', () => {
  const g = crearGlobo({ nombre: 'A' }), sin = crearGlobo({ nombre: 'Sin' });
  pasarDias(3); const a = atender(g).accion;
  pasarDias(9); igual(g.altura < sin.altura, true);
  quitarAccion(a);
  cerca(g.altura, sin.altura); igual(g.diario, sin.diario);
});
prueba('si ese día hubo otra tarea, el globo no se mueve', () => {
  const g = crearGlobo({ nombre: 'A' });
  pasarDias(3); const a = atender(g).accion; atender(g);
  pasarDias(9); const altura = g.altura;
  quitarAccion(a); cerca(g.altura, altura);
});
prueba('eliminar la tarea que hizo salir la paloma deshace el rescate y su motivo', () => {
  const g = globoEnAltura(0.1, { periodicidadX: 30 }), a = atender(g).accion;
  fijarMotivo(g.id, hoy(), 'olvido'); pasarDias(5);
  igual(estado.rescates.length, 1);
  quitarAccion(a);
  cerca(g.altura, 0.1); igual([g.rescate, estado.rescates, estado.motivos], [null, [], []]);
});
prueba('eliminar una completada que se repite no corta la serie', () => {
  const g = crearGlobo({ nombre: 'A' }), a = crearAccion(g, 'Regar', { cada: 1, unidad: 'dia' });
  completarAccion(a); quitarAccion(a);
  igual(estado.acciones.map((x) => [x.estado, x.vence]), [['pendiente', '2026-03-02']]);
});
prueba('en un globo soltado también se puede corregir el historial', () => {
  const g = crearGlobo({ nombre: 'A', periodicidadX: 1 });
  pasarDias(3); const a = atender(g).accion; cerca(g.altura, 0.4375 / 2);
  soltarGlobo(g); pasarDias(4); quitarAccion(a);
  cerca(g.altura, 0.4375); igual([g.estadoGlobo, g.ultimoRecalculo], ['soltado', '2026-03-04']);
});

grupo('Tareas que se repiten');
prueba('al completarla aparece la siguiente; al desmarcarla se va', () => {
  const g = crearGlobo({ nombre: 'A' });
  const a = crearAccion(g, 'Regar', { cada: 2, unidad: 'dia' });
  igual(completarAccion(a).vuelve, '2026-03-03');
  igual(estado.acciones.length, 2); igual(enEspera(estado.acciones[1]), true);
  descompletarAccion(a);
  igual(estado.acciones.length, 1);
});
prueba('sumar un mes no se pasa del último día', () => {
  igual(siguienteFecha('2026-01-31', { cada: 1, unidad: 'mes' }), '2026-02-28');
  igual(siguienteFecha('2026-12-15', { cada: 2, unidad: 'mes' }), '2027-02-15');
});

grupo('Vidas completas, iguales a las de antes de la fase 1');
for (const semilla in REFERENCIA) {
  prueba('semilla ' + semilla, () => {
    const fotos = [];
    vivir(Number(semilla), 150, (d) => { if (d % 6 === 5) fotos.push(foto()); });
    REFERENCIA[semilla].fotos.forEach((f, i) => igual(fotos[i], f, 'foto ' + i));
    igual(fotoDeRescates(), REFERENCIA[semilla].rescates, 'rescates');
  });
}
