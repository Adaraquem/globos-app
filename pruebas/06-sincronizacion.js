/* GLOBOS — pruebas/06-sincronizacion.js
   Dos "dispositivos" contra una nube de mentira que se porta como las funciones
   de supabase/migrations/. Las de verdad se prueban en supabase/pruebas/. */
'use strict';

const YO = { id: '11111111-1111-1111-1111-111111111111', correo: 'yo@ejemplo.com' };
const nubeReal = Object.assign({}, nube);

// Guarda filas por clave, como las tablas. "caida" = sin red.
function montarNube(disponible) {
  const tablas = { globos: {}, versiones: {}, acciones: {}, motivos: {}, calculos: {}, rescates: {}, bitacora: {} };
  const claveDe = { globos: (f) => f.id, acciones: (f) => f.id, versiones: (f) => f.globo_id + '|' + f.desde, calculos: (f) => f.globo_id, motivos: (f) => f.globo_id + '|' + f.iniciado_dia, rescates: (f) => f.globo_id + '|' + f.iniciado_dia, bitacora: (f) => f.globo_id + '|' + f.dia };
  const n = { tablas: tablas, ajustes: null, subidas: [], bajadas: 0, caida: false, usuario: YO, alSubir: null };
  const orden = (tabla) => Object.keys(tablas[tabla]).sort().map((c) => tablas[tabla][c]).filter((f) => !f.borrado);
  Object.assign(nube, {
    disponible: () => disponible !== false,
    async usuario() { return n.usuario; },
    async bajar() {
      if (n.caida) throw new Error('sin red');
      n.bajadas++;
      const datos = { ajustes: n.ajustes };
      for (const tabla in tablas) datos[tabla] = orden(tabla);
      datos.bitacora = datos.bitacora.map((f) => [f.globo_id, f.dia, f.altura]);
      return JSON.parse(JSON.stringify(datos));
    },
    async subir(cambios, dispositivo, reemplazar) {
      if (n.alSubir) await n.alSubir();
      if (n.caida) throw new Error('sin red');
      cambios = JSON.parse(JSON.stringify(cambios));
      n.subidas.push(cambios);
      if (reemplazar) for (const tabla in tablas) for (const c in tablas[tabla]) tablas[tabla][c].borrado = true;
      for (const tabla in tablas) for (const f of cambios[tabla]) {
        const vieja = tablas[tabla][claveDe[tabla](f)];
        tablas[tabla][claveDe[tabla](f)] = Object.assign(f, { borrado: !reemplazar && !!vieja && !!vieja.borrado && ['globos', 'acciones'].includes(tabla) });
      }
      for (const tabla in cambios.quitados) for (const f of cambios.quitados[tabla]) if (tablas[tabla][claveDe[tabla](f)]) tablas[tabla][claveDe[tabla](f)].borrado = true;
      if (cambios.ajustes) n.ajustes = cambios.ajustes;
    },
  });
  AlmacenSincronizado.programar = () => {};      // en las pruebas se sube a mano
  AlmacenSincronizado.usuario = n.usuario; AlmacenSincronizado.problema = null;
  return n;
}
// Cada dispositivo tiene su propio disco
const discos = {};
async function usarDispositivo(nombre) {
  await almacen.terminar();
  discos[usarDispositivo.actual || 'A'] = new Map(discoDePruebas);
  usarDispositivo.actual = nombre;
  discoDePruebas.clear(); AlmacenLocal.memoria = {};
  for (const [c, x] of discos[nombre] || []) discoDePruebas.set(c, x);
  Object.assign(estado, copiar(ESTADO_INICIAL));
  await cargarEstado();
  recalcularTodo();
  await almacen.terminar();
}
function conNube(nombre, funcion) {
  prueba(nombre, async () => {
    const programar = AlmacenSincronizado.programar;
    for (const d in discos) delete discos[d];
    usarDispositivo.actual = 'A';
    const n = montarNube();
    await cargarEstado();                          // como al abrir la app: deja sus ajustes guardados
    try { await sinAvisos(() => funcion(n)); }
    finally {
      await almacen.terminar();
      for (const metodo of ['disponible', 'usuario', 'bajar', 'subir']) nube[metodo] = nubeReal[metodo];
      AlmacenSincronizado.programar = programar; AlmacenSincronizado.usuario = null; AlmacenSincronizado.problema = null;
    }
  });
}
async function subir() { await almacen.terminar(); return AlmacenSincronizado.subir(); }
// El dispositivo A estrena la cuenta con lo que tenga; el B la abre vacío
async function estrenar() { await almacen.terminar(); AlmacenSincronizado.vincular(YO, true); igual(await subir(), true, 'primera subida'); }
async function abrirEnB() {
  discos.B = new Map([['globos.v2.nube', JSON.stringify({ cuenta: YO.id, correo: YO.correo, dispositivo: 'dB', porSubir: {}, turno: 1, reemplazar: false })]]);
  await usarDispositivo('B');
}

grupo('Sincronización');
prueba('sin nube configurada no se anota nada por subir', async () => {
  nube.datos = () => null;      // aunque NUBES ya tenga un servidor
  try {
    atender(crearGlobo({ nombre: 'A' })); await almacen.terminar();
    igual([nube.disponible(), AlmacenSincronizado.vinculado(), AlmacenSincronizado.pendientes(), localStorage.getItem('globos.v2.nube')], [false, false, 0, null]);
  } finally { nube.datos = nubeReal.datos; }
});
conNube('un globo creado en un dispositivo aparece en el otro al abrir', async () => {
  await estrenar();
  await abrirEnB(); igual(estado.globos, []);
  await usarDispositivo('A');
  atender(crearGlobo({ nombre: 'Familia', material: 'vidrio' }), 'Llamar');
  igual(await subir(), true);
  await usarDispositivo('B');
  igual(estado.globos.map((g) => [g.nombre, g.material]), [['Familia', 'vidrio']]);
  igual(estado.acciones.map((a) => [a.titulo, a.estado]), [['Llamar', 'completada']]);
});
for (const semilla of [21, 99]) {
  conNube('una vida entera (' + semilla + ') se ve igual en los dos, y abrir no sube nada', async (n) => {
    vivir(semilla, 60);
    estado.globos.sort((a, b) => (a.id < b.id ? -1 : 1));      // los dos primeros nacen en el mismo milisegundo: su orden es al azar
    await estrenar();
    const antes = [foto(), retrato()], motivos = copiar(estado.motivos);
    await abrirEnB();
    igual([foto(), retrato()], antes);
    igual(estado.motivos.map((m) => m.id).sort(), motivos.map((m) => m.id).sort());
    igual([AlmacenSincronizado.pendientes(), n.subidas.length], [0, 1]);
    await usarDispositivo('A');
    igual([foto(), retrato(), AlmacenSincronizado.pendientes()], antes.concat([0]));
  });
}
conNube('cada cambio sube solo lo que cambió', async (n) => {
  const g = crearGlobo({ nombre: 'A' }); crearGlobo({ nombre: 'B' });
  await estrenar();
  recalcularTodo(); await subir(); igual(n.subidas.length, 1, 'recalcular no es un cambio');
  crearAccion(g, 'Una'); await subir();
  const c = n.subidas[1];
  igual([c.globos.length, c.acciones.map((a) => a.titulo), c.bitacora.length, c.ajustes], [0, ['Una'], 0, null]);
});
conNube('sin red: lo pendiente sobrevive a cerrar la app y no se pisa al volver', async (n) => {
  const g = crearGlobo({ nombre: 'A' });
  await estrenar();
  n.caida = true;
  crearAccion(g, 'Sin red'); igual(await subir(), false);
  await usarDispositivo('A');                       // cerrar y abrir, todavía sin red
  igual(estado.acciones.map((a) => a.titulo), ['Sin red']);
  n.caida = false;
  await usarDispositivo('A');
  igual([estado.acciones.map((a) => a.titulo), AlmacenSincronizado.pendientes(), Object.keys(n.tablas.acciones).length], [['Sin red'], 0, 1]);
});
conNube('si la subida falla al abrir, no se baja nada encima', async (n) => {
  crearGlobo({ nombre: 'A' }); await estrenar();
  estado.globos[0].nombre = 'Cambiado'; almacen.guardarGlobo(estado.globos[0]); await almacen.terminar();
  const subirBien = nube.subir;
  nube.subir = async () => { throw new Error('sin red'); };
  const bajadas = n.bajadas;
  await usarDispositivo('A');
  igual([estado.globos[0].nombre, n.bajadas], ['Cambiado', bajadas]);
  nube.subir = subirBien;
});
conNube('la primera subida cortada se repite completa', async (n) => {
  crearGlobo({ nombre: 'A' }); crearGlobo({ nombre: 'B' });
  await almacen.terminar();
  n.caida = true; AlmacenSincronizado.vincular(YO, true); igual(await subir(), false);
  n.caida = false;
  await usarDispositivo('A');
  igual([estado.globos.length, Object.keys(n.tablas.globos).length], [2, 2]);
});
conNube('lo que cambia mientras se sube queda para la próxima', async (n) => {
  const g = crearGlobo({ nombre: 'A' }); await estrenar();
  const a = crearAccion(g, 'uno'); await almacen.terminar();
  n.alSubir = async () => { n.alSubir = null; a.titulo = 'dos'; almacen.guardarAccion(a); await almacen.terminar(); };
  await AlmacenSincronizado.subir();
  igual(AlmacenSincronizado.pendientes(), 1);
  await subir();
  igual([n.tablas.acciones[a.id].titulo, AlmacenSincronizado.pendientes()], ['dos', 0]);
});
conNube('una tarea quitada desaparece del otro, y no revive si él la vuelve a subir', async () => {
  const g = crearGlobo({ nombre: 'A' }), a = crearAccion(g, 'Quitar');
  await estrenar(); await abrirEnB();
  igual(estado.acciones.length, 1);
  discos.B = new Map(discoDePruebas);
  await usarDispositivo('A');
  quitarAccion(estado.acciones[0]); await subir();
  // B seguía abierto con la tarea vieja, y la edita
  usarDispositivo.actual = 'A';
  const bajar = nube.bajar; nube.bajar = async () => { throw new Error('sin red'); };
  await usarDispositivo('B');
  igual(estado.acciones.length, 1, 'B aún la tiene');
  estado.acciones[0].titulo = 'Editada'; almacen.guardarAccion(estado.acciones[0]); await subir();
  nube.bajar = bajar;
  await usarDispositivo('B');
  igual(estado.acciones, [], a.id);
});
conNube('una tarea hecha en otro dispositivo rehace la altura de los días pasados', async () => {
  const g = crearGlobo({ nombre: 'A', periodicidadX: 1 });
  await estrenar(); await abrirEnB(); await usarDispositivo('A');
  pasarDias(3); atender(estado.globos[0], 'Hoy'); await subir();
  const antes = [foto(), retrato()];
  await usarDispositivo('B');
  igual([foto(), retrato()], antes, g.id);
});
conNube('los parámetros viajan con la cuenta; el sonido y el reloj, no', async () => {
  crearGlobo({ nombre: 'A' });
  await estrenar(); await abrirEnB(); await usarDispositivo('A');
  cambiarParametros({ lambdaCaucho: 0.4 }); estado.dispositivo.sonido = false; guardarDispositivo(); await subir();
  await usarDispositivo('B');
  igual([parametros().lambdaCaucho, estado.dispositivo.sonido], [0.4, true]);
});
conNube('una sesión de otra cuenta no sube ni baja nada', async (n) => {
  crearGlobo({ nombre: 'Mío' }); await estrenar();
  n.usuario = { id: '22222222-2222-2222-2222-222222222222', correo: 'otra@ejemplo.com' };
  crearGlobo({ nombre: 'Otro' });
  igual(await subir(), false);
  const bajadas = n.bajadas, subidas = n.subidas.length;
  await usarDispositivo('A');
  igual([AlmacenSincronizado.porElegir(), estado.globos.length, n.bajadas, n.subidas.length], [true, 2, bajadas, subidas]);
});
conNube('sin sesión se sigue trabajando con la copia local', async (n) => {
  crearGlobo({ nombre: 'A' }); await estrenar();
  n.usuario = null;
  await usarDispositivo('A');
  crearGlobo({ nombre: 'B' });
  igual([await subir(), estado.globos.length, AlmacenSincronizado.pendientes() > 0], [false, 2, true]);
  n.usuario = YO;
  await usarDispositivo('A');
  igual([estado.globos.length, Object.keys(n.tablas.globos).length], [2, 2]);
});
