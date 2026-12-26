/* GLOBOS — pruebas/04-datos.js
   La cola de guardado, los formatos 1 y 2, las copias y la zona horaria. */
'use strict';

const enDisco = (nombre) => JSON.parse(localStorage.getItem('globos.v2.' + nombre));
// Como cerrar la app y volver a abrirla
async function reabrir() {
  await almacen.terminar();
  Object.assign(estado, copiar(ESTADO_INICIAL));
  await cargarEstado();
}
// Un destino de mentira que tarda, apunta lo que le llega y puede fallar
function destinoLento() {
  const d = { llegadas: [], fallar: false, enCurso: 0 };
  const recibir = (metodo) => async (valor) => {
    if (d.enCurso) throw new Error('dos escrituras a la vez');
    d.enCurso++;
    for (let i = 0; i < 5; i++) await null;
    d.enCurso--;
    if (d.fallar) throw new Error('sin red');
    d.llegadas.push(metodo + ':' + (valor && valor.id ? valor.id + (valor.titulo ? '=' + valor.titulo : '') : valor));
  };
  for (const m of ['guardarGlobo', 'guardarCalculo', 'guardarAccion', 'eliminarAccion', 'borrarTodo', 'reemplazarTodo']) d[m] = recibir(m);
  return d;
}
async function sinAvisos(funcion) {           // los fallos a propósito no ensucian la consola
  const original = console.warn;
  console.warn = () => {};
  try { return await funcion(); } finally { console.warn = original; }
}

grupo('La cola de guardado');
prueba('escribe en orden, de a uno', async () => {
  const d = destinoLento(), cola = conCola(d);
  cola.guardarAccion({ id: 'a1' }); cola.guardarAccion({ id: 'a2' }); cola.eliminarAccion('a1b');
  igual(await cola.terminar(), true);
  igual(d.llegadas, ['guardarAccion:a1', 'guardarAccion:a2', 'eliminarAccion:a1b']);
});
prueba('si algo cambia varias veces seguidas, solo escribe lo último', async () => {
  const d = destinoLento(), cola = conCola(d), a = { id: 'a1', titulo: 'uno' };
  cola.guardarAccion(a); a.titulo = 'dos'; cola.guardarAccion(a);
  a.titulo = 'sin guardar';
  await cola.terminar();
  igual(d.llegadas, ['guardarAccion:a1=dos']);
});
prueba('lo que no cambió no se vuelve a escribir', async () => {
  const d = destinoLento(), cola = conCola(d);
  cola.guardarAccion({ id: 'a1' }); await cola.terminar();
  cola.guardarAccion({ id: 'a1' }); await cola.terminar();
  igual(d.llegadas.length, 1);
});
prueba('volver atrás mientras se escribe también se guarda', async () => {
  const d = destinoLento(), cola = conCola(d);
  cola.guardarAccion({ id: 'a1', titulo: 'A' }); await cola.terminar();
  cola.guardarAccion({ id: 'a1', titulo: 'B' }); await null; await null;
  cola.guardarAccion({ id: 'a1', titulo: 'A' }); await cola.terminar();
  igual(d.llegadas[d.llegadas.length - 1], 'guardarAccion:a1=A');
});
prueba('un fallo no pierde el cambio ni el orden', () => sinAvisos(async () => {
  const d = destinoLento(), cola = conCola(d);
  d.fallar = true;
  cola.guardarAccion({ id: 'a1' }); cola.guardarAccion({ id: 'a2' });
  igual(await cola.terminar(), false); igual(cola.pendientes(), 2);
  d.fallar = false;
  cola.guardarAccion({ id: 'a3' });
  igual(await cola.terminar(), true);
  igual(d.llegadas, ['guardarAccion:a1', 'guardarAccion:a2', 'guardarAccion:a3']);
}));
prueba('si falla y ya hay algo más nuevo, gana lo nuevo', () => sinAvisos(async () => {
  const d = destinoLento(), cola = conCola(d);
  d.fallar = true;
  cola.guardarAccion({ id: 'a1', titulo: 'viejo' }); await null; await null;
  cola.guardarAccion({ id: 'a1', titulo: 'nuevo' }); await cola.terminar();
  d.fallar = false; await cola.terminar();
  igual(d.llegadas, ['guardarAccion:a1=nuevo']);
}));
prueba('borrar todo descarta lo que esperaba', async () => {
  const d = destinoLento(), cola = conCola(d);
  cola.guardarAccion({ id: 'a1' });
  igual(await cola.borrarTodo(), true);
  igual(d.llegadas, ['borrarTodo:null']);
  cola.guardarAccion({ id: 'a1' }); await cola.terminar();
  igual(d.llegadas.length, 2, 'y después se puede volver a guardar lo mismo');
});

grupo('Hechos y cálculo, cuenta y dispositivo');
prueba('se guardan por separado y al abrir vuelven juntos', async () => {
  const g = globoEnAltura(0.9);
  atender(g); fijarMotivo(g.id, hoy(), 'olvido');
  estado.dispositivo.desfaseDias = 2; guardarDispositivo(); guardarAjustes();
  recalcularTodo();
  await almacen.terminar();
  const antes = copiar(estado);
  igual(enDisco('globos')[0].altura, undefined); igual(enDisco('globos')[0].nombre, 'Globo');
  igual(enDisco('calculos')[0].nombre, undefined); cerca(enDisco('calculos')[0].altura, 0.675);
  igual(enDisco('ajustes').desfaseDias, undefined); igual(enDisco('dispositivo').desfaseDias, 2);
  igual(enDisco('motivos').map((m) => m.motivo), ['olvido']);
  await reabrir();
  igual(foto(), hoy() + ' 0.675000p1/4');
  igual(estado.globos[0].diario, antes.globos[0].diario); igual(estado.dispositivo.desfaseDias, 2);
});
prueba('si se pierde el cálculo, se rehace desde los hechos', async () => {
  vivir(21, 60);
  await almacen.terminar();
  const antes = [foto(), fotoDeRescates()], enero = copiar(estado.globos.map((g) => g.graciaDesde));
  localStorage.removeItem('globos.v2.calculos'); AlmacenLocal.memoria = {};
  await reabrir();
  igual([foto(), fotoDeRescates()], antes); igual(estado.globos.map((g) => g.graciaDesde), enero);
});

// Lo que guardaba la app antes de la fase 1
function datosVersion1() {
  return {
    app: 'globos', version: 1, exportado: '2026-03-01T15:00:00.000Z',
    globos: [
      { id: 'g1', nombre: 'Salud', color: '#FF4D4D', peso: 4, material: 'vidrio', periodicidadN: 1, periodicidadX: 3, padreId: null, compensacion: 50, notaProposito: 'n', altura: 0.4, alturaAmanecer: 0.6,
        ultimoRecalculo: '2026-03-01', rescate: { diasRequeridos: 3, alturaInicial: 0.6, diasCumplidos: ['2026-03-01'], iniciadoEn: '2026-03-01', motivo: 'evitacion', terminadoEn: null }, rescateAmanecer: null,
        estadoGlobo: 'activo', creadoEn: '2026-02-01', graciaDesde: '2026-02-01', participaba: true, soltadoEn: null, diario: { '2026-02-27': 0.1, '2026-02-28': 0.2, '2026-03-01': 0.4 } },
      { id: 'g2', nombre: 'Viejo', color: '#FFD23B', peso: 1, material: 'caucho', periodicidadN: 1, periodicidadX: 7, padreId: null, compensacion: 50, notaProposito: '', altura: 0.25, alturaAmanecer: 0.25,
        ultimoRecalculo: '2026-02-20', rescate: null, rescateAmanecer: null, estadoGlobo: 'soltado', creadoEn: '2026-02-01', graciaDesde: '2026-02-01', participaba: true, soltadoEn: '2026-02-20', diario: { '2026-02-20': 0.25 } },
    ],
    acciones: [{ id: 'a1', globoId: 'g1', titulo: 'Correr', nota: '', vence: null, estado: 'completada', completadaEn: '2026-03-01T14:00:00.000Z', creadaEn: '2026-03-01T13:00:00.000Z', repite: null }],
    rescates: [{ id: 'g2|2026-02-10', globoId: 'g2', fecha: '2026-02-12', iniciadoEn: '2026-02-10', alturaInicial: 0.5, diasRequeridos: 3, motivo: 'olvido', terminado: true }],
    ajustes: { desfaseDias: 0, sonido: false, ultimoDiaVisto: '2026-03-01', parametros: { lambdaCaucho: 0.3 } },
  };
}
async function revisarVersion1() {
  igual(estado.globos.map((g) => [g.nombre, g.altura, g.peso]), [['Salud', 0.4, 4], ['Viejo', 0.25, 1]]);
  recalcularTodo();
  if (Math.abs(estado.globos[0].altura - 0.4) > 1e-9) throw new Error('la altura cambió: ' + estado.globos[0].altura);
  igual(estado.globos[0].rescate.motivo, 'evitacion');
  igual(estado.motivos.map((m) => [m.id, m.motivo]).sort(), [['g1|2026-03-01', 'evitacion'], ['g2|2026-02-10', 'olvido']]);
  igual(estado.dispositivo.sonido, false); igual(estado.ajustes.sonido, undefined);
  igual(parametros().lambdaCaucho, 0.3); igual(parametros().lambdaVidrio, 0.5);
  igual(estado.acciones[0].diaLocal, '2026-03-01');
  const antes = [foto(), fotoDeRescates(), estado.globos.map((g) => g.diario)];
  rebobinarTodo();
  igual([foto(), fotoDeRescates(), estado.globos.map((g) => g.diario)].map((x) => (Array.isArray(x) ? JSON.stringify(x).length : x)), antes.map((x) => (Array.isArray(x) ? JSON.stringify(x).length : x)), 'rebobinar no mueve nada');
}

grupo('Del formato 1 al 2');
prueba('lo guardado en el navegador se pasa solo, y lo viejo queda de respaldo', async () => {
  const v1 = datosVersion1();
  for (const n of ['globos', 'acciones', 'rescates', 'ajustes']) localStorage.setItem('globos.v1.' + n, JSON.stringify(v1[n]));
  await reabrir();
  await revisarVersion1();
  igual(JSON.parse(localStorage.getItem('globos.v1.globos')), v1.globos);
  crearGlobo({ nombre: 'Nuevo' });
  await reabrir();
  igual(estado.globos.length, 3, 'no se vuelve a pasar lo viejo');
});
prueba('BORRAR TODO también borra lo viejo', async () => {
  localStorage.setItem('globos.v1.globos', JSON.stringify(datosVersion1().globos));
  await reabrir(); await almacen.borrarTodo(); await reabrir();
  igual(estado.globos, []);
});
prueba('un globo de antes de la bitácora la reconstruye', async () => {
  const v1 = datosVersion1();
  delete v1.globos[0].diario;
  localStorage.setItem('globos.v1.globos', JSON.stringify(v1.globos));
  await reabrir();
  igual(Object.keys(estado.globos[0].diario).length > 25, true);
});

grupo('Copias');
prueba('se lee una copia de la versión 1', async () => {
  igual(await almacen.reemplazarTodo(leerCopia(datosVersion1())), true);
  await reabrir();
  await revisarVersion1();
});
prueba('exportar e importar la versión 2 deja todo igual', async () => {
  vivir(99, 60);
  const copia = JSON.parse(JSON.stringify(datosDeCopia())), antes = [foto(), fotoDeRescates()];
  igual(copia.version, 2);
  await almacen.borrarTodo(); await almacen.reemplazarTodo(leerCopia(copia)); await reabrir();
  igual([foto(), fotoDeRescates()], antes);
  const otra = JSON.parse(JSON.stringify(datosDeCopia()));
  delete copia.exportado; delete otra.exportado;      // la hora en que se exportó sí cambia
  igual(otra, copia);
});
prueba('rechaza lo que no es una copia y las de versiones futuras', () => {
  for (const malo of [null, {}, { app: 'otra', globos: [] }, { app: 'globos' }, { app: 'globos', version: 3, globos: [] }]) {
    let error = null;
    try { leerCopia(malo); } catch (e) { error = e; }
    if (!error) throw new Error('aceptó ' + JSON.stringify(malo));
  }
});

grupo('Qué día es');
prueba('el día se cuenta en Bogotá, esté donde esté el aparato', () => {
  igual(fechaISO(new Date('2026-03-02T04:59:00Z')), '2026-03-01');
  igual(fechaISO(new Date('2026-03-02T05:00:00Z')), '2026-03-02');
  igual(fechaISO(new Date('2027-01-01T03:00:00Z')), '2026-12-31');
});
prueba('la zona y la hora de corte se pueden cambiar', () => {
  estado.ajustes.zonaHoraria = 'Europe/Madrid';
  igual(fechaISO(new Date('2026-03-01T23:30:00Z')), '2026-03-02');
  estado.ajustes.zonaHoraria = 'America/Bogota'; estado.ajustes.horaDeCorte = 4;
  igual(fechaISO(new Date('2026-03-02T08:59:00Z')), '2026-03-01');
  igual(fechaISO(new Date('2026-03-02T09:00:00Z')), '2026-03-02');
});
prueba('cambiar de zona no mueve las tareas ya hechas', () => {
  relojDePruebas = Date.UTC(2026, 2, 2, 3, 0, 0);   // 10 p. m. del 1 de marzo en Bogotá
  const a = atender(crearGlobo({ nombre: 'A' })).accion;
  estado.ajustes.zonaHoraria = 'Asia/Tokyo';
  igual(diaDeAccion(a), '2026-03-01');
});
