/* GLOBOS — pruebas/06-sincronizacion.js
   Dos "dispositivos" contra una nube de mentira que se porta como las funciones
   de supabase/migrations/. supabase/pruebas/ corre estas mismas pruebas contra las
   de verdad: si aquí pasan y allá no, la de mentira está mal. */
'use strict';

const YO = { id: '11111111-1111-1111-1111-111111111111', correo: 'yo@ejemplo.com' };
const nubeReal = Object.assign({}, nube);

/* Guarda filas por clave, como las tablas. "hora" es su reloj, que no tiene que ser el del dispositivo. */
function servidorDeMentira(hora) {
  const tablas = { globos: {}, versiones: {}, acciones: {}, motivos: {}, ajustes: {}, calculos: {}, rescates: {}, bitacora: {} };
  const claveDe = { globos: (f) => f.id, acciones: (f) => f.id, versiones: (f) => f.globo_id + '|' + f.desde, calculos: (f) => f.globo_id, motivos: (f) => f.globo_id + '|' + f.iniciado_dia, rescates: (f) => f.globo_id + '|' + f.iniciado_dia, bitacora: (f) => f.globo_id + '|' + f.dia, ajustes: () => 'yo' };
  const HEREDAN = ['peso', 'material', 'periodicidad_n', 'periodicidad_x', 'padre_id', 'compensacion', 'estado', 'gracia_desde', 'en_escena', 'participa'];
  let revision = 0;
  const poner = (tabla, clave, fila) => { fila.revision = ++revision; tablas[tabla][clave] = fila; };
  const quitar = (tabla, clave) => { const f = tablas[tabla][clave]; if (f && !f.borrado_en) poner(tabla, clave, Object.assign(f, { borrado_en: 'sí' })); };
  const lista = (tabla, sirve) => Object.keys(tablas[tabla]).sort().map((c) => tablas[tabla][c]).filter(sirve);
  const paquete = (sirve, sirveCalculo) => {
    const datos = { revision: ++revision, ahora: hora(), ajustes: lista('ajustes', sirve)[0] || null };
    for (const t of ['globos', 'versiones', 'acciones', 'motivos']) datos[t] = lista(t, sirve);
    for (const t of ['calculos', 'rescates', 'bitacora']) datos[t] = lista(t, sirveCalculo);
    datos.bitacora = datos.bitacora.map((f) => [f.globo_id, f.dia, f.altura]);
    return copiar(datos);
  };
  // Campo por campo, gana el último
  const mezclar = (vieja, llega) => {
    for (const campo in llega.cambios_en) llega.cambios_en[campo] = Math.min(llega.cambios_en[campo], hora());      // nada viene del futuro
    if (!vieja) return llega;
    const f = Object.assign({}, vieja, { cambios_en: Object.assign({}, vieja.cambios_en) });
    for (const campo in llega.cambios_en) if (llega.cambios_en[campo] >= (vieja.cambios_en[campo] || 0)) { f[campo] = llega[campo]; f.cambios_en[campo] = llega.cambios_en[campo]; }
    return f;
  };
  // Lo de un globo eliminado no baja, aunque no esté marcado
  const vivo = (f) => !f.borrado_en && !(f.globo_id && tablas.globos[f.globo_id].borrado_en);
  return {
    bajar: async () => paquete(vivo, vivo),
    async sincronizar(cambios, dispositivo, desde, reemplazar) {
      cambios = copiar(cambios);
      if (reemplazar) for (const t in tablas) if (t !== 'ajustes') for (const c in tablas[t]) quitar(t, c);
      for (const g of cambios.quitados.globos) quitar('globos', g.id);      // va antes que lo demás, como en js/02b-nube.js
      const siguientes = [];
      for (const a of cambios.acciones) siguientes.push((tablas.acciones[a.id] || {}).siguiente_id, a.siguiente_id);
      for (const t of ['globos', 'versiones', 'acciones', 'motivos', 'ajustes']) for (const llega of t === 'ajustes' ? [cambios.ajustes].filter(Boolean) : cambios[t]) {
        const clave = claveDe[t](llega), vieja = reemplazar ? null : tablas[t][clave], f = mezclar(vieja, llega);
        if (t === 'versiones' || (t === 'motivos' && (f.cambios_en.motivo || 0) >= (f.cambios_en.borrado || 0))) f.borrado_en = null;
        poner(t, clave, f);
      }
      if (!reemplazar) {
        const globos = tablas.globos, sacar = Object.keys(globos).filter((c) => { const g = globos[c], p = g.padre_id && globos[g.padre_id]; return p && !g.borrado_en && (p.padre_id || p.borrado_en); });
        for (const c of sacar) poner('globos', c, Object.assign(globos[c], { padre_id: null, cambios_en: Object.assign({}, globos[c].cambios_en, { padre_id: hora() }) }));
        for (const id of siguientes) if (id && tablas.acciones[id] && tablas.acciones[id].estado === 'pendiente' && !lista('acciones', (a) => a.siguiente_id === id && !a.borrado_en).length) quitar('acciones', id);
      }
      for (const globoId of new Set(cambios.versiones.map((v) => v.globo_id))) {
        const arrastra = {};
        for (const v of lista('versiones', (x) => x.globo_id === globoId && !x.borrado_en)) {
          for (const campo of HEREDAN) if (campo in v.cambios_en) arrastra[campo] = v[campo];
          if (Object.keys(arrastra).some((campo) => v[campo] !== arrastra[campo])) poner('versiones', claveDe.versiones(v), Object.assign(v, arrastra));
        }
      }
      for (const t of ['calculos', 'rescates', 'bitacora']) for (const f of cambios[t]) poner(t, claveDe[t](f), f);
      for (const f of cambios.quitados.motivos) {
        const m = tablas.motivos[claveDe.motivos(f)];
        if (m && !m.borrado_en && f.hora >= (m.cambios_en.motivo || 0)) { m.cambios_en.borrado = f.hora; quitar('motivos', claveDe.motivos(f)); }
      }
      for (const t of ['acciones', 'rescates', 'bitacora']) for (const f of cambios.quitados[t]) quitar(t, claveDe[t](f));
      return paquete((f) => f.revision > desde, (f) => f.revision > desde && !f.borrado_en);
    },
  };
}
let crearServidor = servidorDeMentira;      // supabase/pruebas/ pone aquí uno de verdad

// "avion" = el dispositivo sabe que no tiene red. "caida" = la hay, pero no llega. "seCorta" = el servidor lo recibió, pero la respuesta se perdió.
// "adelanto" = cuánto está adelantado el reloj de este dispositivo frente al del servidor.
function montarNube() {
  const n = { subidas: [], llamadas: 0, avion: false, caida: false, seCorta: false, adelanto: 0, usuario: YO, alSubir: null };
  const servidor = crearServidor(() => Date.now() - n.adelanto);
  n.bajar = servidor.bajar;
  Object.assign(nube, {
    disponible: () => true,
    sinRed: () => n.avion,
    async usuario() { return n.usuario; },
    async bajar() { if (n.caida) throw new Error('sin red'); return servidor.bajar(); },
    async sincronizar(cambios, dispositivo, desde, reemplazar) {
      n.llamadas++;
      if (n.caida) throw new Error('sin red');
      const algo = Object.keys(cambios).some((t) => (t === 'quitados' ? Object.keys(cambios.quitados).some((q) => cambios.quitados[q].length) : t === 'ajustes' ? cambios.ajustes : cambios[t].length));
      if (algo) n.subidas.push(copiar(cambios));
      const respuesta = await servidor.sincronizar(cambios, dispositivo, desde, reemplazar);
      if (n.alSubir) await n.alSubir();
      if (n.seCorta) throw new Error('se cortó');
      return respuesta;
    },
  });
  AlmacenSincronizado.programar = (ms) => { n.espera = ms; };      // en las pruebas se sincroniza a mano
  Object.assign(AlmacenSincronizado, { usuario: n.usuario, problema: null, fallos: 0 });
  return n;
}
// Cada dispositivo tiene su propio disco
const discos = {};
async function usarDispositivo(nombre) {
  await almacen.recibir(() => {                    // cada uno con su cola: que no recuerde lo que escribió en el otro
    discos[usarDispositivo.actual || 'A'] = new Map(discoDePruebas);
    usarDispositivo.actual = nombre;
    discoDePruebas.clear(); AlmacenLocal.memoria = {};
    for (const [c, x] of discos[nombre] || []) discoDePruebas.set(c, x);
  });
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
      for (const metodo of ['disponible', 'usuario', 'bajar', 'sincronizar']) nube[metodo] = nubeReal[metodo];
      Object.assign(AlmacenSincronizado, { programar: programar, usuario: null, problema: null, fallos: 0 });
    }
  });
}
const sincronizar = () => AlmacenSincronizado.sincronizar();
const pendientes = () => AlmacenSincronizado.pendientes();
const minutos = (n) => { relojDePruebas += n * 60000; };
// El dispositivo A estrena la cuenta con lo que tenga; el B la abre vacío
async function estrenar() { await almacen.terminar(); AlmacenSincronizado.vincular(YO, true); igual(await sincronizar(), true, 'primera subida'); }
async function abrirEnB() {
  discos.B = new Map([['globos.v2.nube', JSON.stringify({ cuenta: YO.id, correo: YO.correo, dispositivo: 'dB', porSubir: {}, turno: 1, reemplazar: false })]]);
  await usarDispositivo('B');
}
// Abrir un dispositivo sin red, hacer algo y dejarlo así: lo suyo queda pendiente
async function sinRed(n, nombre, funcion) {
  n.caida = true;
  await usarDispositivo(nombre); await funcion(); await sincronizar();
  n.caida = false;
}
// Los dos con red, hasta que no quede nada por contarse
async function ponerAlDia() {
  for (const d of ['A', 'B', 'A', 'B']) { await usarDispositivo(d); if (!(await sincronizar())) throw AlmacenSincronizado.problema; }
}
// Todo lo que se decide y todo lo que se ve, sin importar el orden de las listas
function fotoCompleta() {
  const porId = (lista) => lista.slice().sort((a, b) => (a.id < b.id ? -1 : 1));
  const canon = (x) => { if (!x || typeof x !== 'object') return x; if (Array.isArray(x)) return x.map(canon); const s = {}; for (const k of Object.keys(x).sort()) if (x[k] !== null && x[k] !== undefined) s[k] = canon(x[k]); return s; };
  return canon({ globos: porId(estado.globos), acciones: porId(estado.acciones), motivos: porId(estado.motivos), rescates: porId(estado.rescates), ajustes: estado.ajustes });
}
async function igualesEnLosDos(que) {
  await ponerAlDia();
  await usarDispositivo('A'); const enA = fotoCompleta();
  await usarDispositivo('B'); const enB = fotoCompleta();
  for (const lista in enA) {
    if (!Array.isArray(enA[lista])) { igual(enB[lista], enA[lista], (que || '') + ' ' + lista); continue; }
    igual(enB[lista].map((x) => x.id), enA[lista].map((x) => x.id), (que || '') + ' ' + lista);
    enA[lista].forEach((x, i) => { for (const campo of Object.keys(Object.assign({}, x, enB[lista][i]))) igual(enB[lista][i][campo], x[campo], (que || '') + ' ' + lista + ' ' + x.id + ' ' + campo); });
  }
  igual(pendientes(), 0, 'pendientes');
}
const globoLlamado = (nombre) => estado.globos.find((g) => g.nombre === nombre);
const tareaLlamada = (titulo) => estado.acciones.find((a) => a.titulo === titulo);
function editarTarea(titulo, datos) { const a = tareaLlamada(titulo); Object.assign(a, datos); almacen.guardarAccion(a); }

grupo('Sincronización: lo básico');
prueba('sin nube configurada no se anota nada por subir', async () => {
  nube.datos = () => null;      // aunque NUBES ya tenga un servidor
  try {
    atender(crearGlobo({ nombre: 'A' })); await almacen.terminar();
    igual([nube.disponible(), AlmacenSincronizado.vinculado(), pendientes(), localStorage.getItem('globos.v2.nube')], [false, false, 0, null]);
  } finally { nube.datos = nubeReal.datos; }
});
conNube('un globo creado en un dispositivo aparece en el otro al abrir', async () => {
  await estrenar();
  await abrirEnB(); igual(estado.globos, []);
  await usarDispositivo('A');
  atender(crearGlobo({ nombre: 'Familia', material: 'vidrio' }), 'Llamar');
  igual(await sincronizar(), true);
  await usarDispositivo('B');
  igual(estado.globos.map((g) => [g.nombre, g.material]), [['Familia', 'vidrio']]);
  igual(estado.acciones.map((a) => [a.titulo, a.estado]), [['Llamar', 'completada']]);
});
conNube('lo que llega se ve sin recargar, y avisa a la pantalla', async () => {
  const g = crearGlobo({ nombre: 'A', periodicidadX: 1 }); crearAccion(g, 'Una');
  await estrenar(); await abrirEnB();
  await usarDispositivo('A'); completarAccion(tareaLlamada('Una')); await sincronizar();
  const otra = new Map(discoDePruebas);
  // B sigue abierta: no se vuelve a cargar, solo sincroniza
  const cargado = nube.sincronizar; nube.sincronizar = async () => { throw new Error('sin red'); };
  await usarDispositivo('B'); nube.sincronizar = cargado;
  igual(tareaLlamada('Una').estado, 'pendiente');
  let avisos = 0; alLlegarCambios = () => { avisos++; };
  try { await sincronizar(); await sincronizar(); } finally { alLlegarCambios = null; }
  igual([tareaLlamada('Una').estado, avisos, otra.size > 0], ['completada', 1, true]);
});
for (const semilla of [21, 99]) {
  conNube('una vida entera (' + semilla + ') se ve igual en los dos, y abrir no sube nada', async (n) => {
    vivir(semilla, 60);
    await estrenar();
    const antes = fotoCompleta();
    await abrirEnB();
    igual(fotoCompleta(), antes);
    igual([pendientes(), n.subidas.length], [0, 1]);
    await usarDispositivo('A');
    igual(fotoCompleta(), antes); igual([pendientes(), n.subidas.length], [0, 1]);
  });
}
conNube('cada cambio sube solo lo que cambió, y dice qué campo', async (n) => {
  const g = crearGlobo({ nombre: 'A' }); crearGlobo({ nombre: 'B' }); crearAccion(g, 'Una');
  await estrenar();
  recalcularTodo(); await sincronizar(); igual(n.subidas.length, 1, 'recalcular no es un cambio');
  editarTarea('Una', { nota: 'con nota' }); await sincronizar();
  const c = n.subidas[1];
  igual([c.globos.length, c.versiones.length, c.acciones.map((a) => Object.keys(a.cambios_en)), c.bitacora.length, c.ajustes], [0, 0, [['nota']], 0, null]);
  editarGlobo(globoLlamado('A'), { peso: 5 }); await sincronizar();
  igual([n.subidas[2].globos.map((x) => Object.keys(x.cambios_en)), n.subidas[2].versiones.map((x) => Object.keys(x.cambios_en))], [[['peso']], [['peso']]]);
});
conNube('la segunda vez solo baja lo nuevo', async () => {
  vivir(7, 20); await estrenar();
  const bajadas = [], bien = nube.sincronizar;
  nube.sincronizar = async (...x) => { const r = await bien(...x); bajadas.push(r.globos.length + r.versiones.length + r.acciones.length + r.bitacora.length); return r; };
  await sincronizar(); igual(bajadas, [0]);
  crearAccion(estado.globos.find(estaEnEscena), 'Nueva'); await sincronizar(); igual(bajadas[1] < 5, true, 'bajó ' + bajadas[1]);
});
conNube('los parámetros viajan con la cuenta; el sonido y el reloj, no', async () => {
  crearGlobo({ nombre: 'A' });
  await estrenar(); await abrirEnB(); await usarDispositivo('A');
  cambiarParametros({ lambdaCaucho: 0.4 }); estado.dispositivo.sonido = false; guardarDispositivo(); await sincronizar();
  await usarDispositivo('B');
  igual([parametros().lambdaCaucho, estado.dispositivo.sonido], [0.4, true]);
});

grupo('Sincronización: sin red');
conNube('lo pendiente sobrevive a cerrar la app y se sube al volver la red', async (n) => {
  const g = crearGlobo({ nombre: 'A' });
  await estrenar();
  n.caida = true;
  crearAccion(g, 'Sin red'); igual(await sincronizar(), false);
  await usarDispositivo('A');                       // cerrar y abrir, todavía sin red
  igual([estado.acciones.map((a) => a.titulo), pendientes()], [['Sin red'], 1]);
  n.caida = false;
  await usarDispositivo('A');
  igual([estado.acciones.map((a) => a.titulo), pendientes(), (await n.bajar()).acciones.length], [['Sin red'], 0, 1]);
});
conNube('en modo avión abre enseguida con la copia local, sin preguntarle nada a la nube', async (n) => {
  crearGlobo({ nombre: 'A' }); await estrenar();
  let preguntas = 0; const antes = n.llamadas;
  n.avion = true; nube.usuario = async () => { preguntas++; return YO; };
  await usarDispositivo('A');
  igual([preguntas, n.llamadas - antes, estado.globos.length, AlmacenSincronizado.vinculado(), !!AlmacenSincronizado.problema], [0, 0, 1, true, true]);
});
// El criterio de "hecho" de la fase 3
conNube('una tarea completada sin red en el celular rehace las alturas en el computador', async (n) => {
  crearAccion(crearGlobo({ nombre: 'Correr', periodicidadX: 1 }), 'Salir');
  await estrenar(); await abrirEnB();
  await usarDispositivo('A'); pasarDias(3); await sincronizar();
  await sinRed(n, 'B', () => completarAccion(tareaLlamada('Salir')));     // el celular, sin red, el día 3
  pasarDias(2);
  await usarDispositivo('A'); const sinSaber = globoLlamado('Correr').altura;
  await igualesEnLosDos();
  igual([tareaLlamada('Salir').estado, globoLlamado('Correr').altura < sinSaber], ['completada', true]);
});
conNube('si el navegador está lleno, lo que llega no se da por bajado', async () => {
  const g = crearGlobo({ nombre: 'A' }); await estrenar(); await abrirEnB(); await usarDispositivo('A');
  await usarDispositivo('B'); const enB = new Map(discoDePruebas);
  await usarDispositivo('A'); crearAccion(buscarGlobo(g.id), 'Nueva'); await sincronizar();
  const bien = nube.sincronizar; nube.sincronizar = async () => { throw new Error('sin red'); };
  await usarDispositivo('B'); nube.sincronizar = bien;
  const poner = localStorage.setItem;
  localStorage.setItem = function (clave, texto) { if (clave === 'globos.v2.acciones' && texto.length > 2) throw new Error('lleno'); return poner.call(this, clave, texto); };
  try { igual([await sincronizar(), AlmacenSincronizado.problema.sinEspacio, estado.acciones.length, discoDePruebas.get('globos.v2.globos')], [false, true, 0, enB.get('globos.v2.globos')]); }
  finally { localStorage.setItem = poner; }
  igual([await sincronizar(), estado.acciones.map((a) => a.titulo)], [true, ['Nueva']]);
});
conNube('los reintentos se van espaciando, y vuelven a empezar cuando hay red', async (n) => {
  crearGlobo({ nombre: 'A' }); await estrenar();
  const esperas = [];
  n.caida = true;
  for (let i = 0; i < 6; i++) { await sincronizar(); esperas.push(n.espera / 1000); }
  igual(esperas, [5, 15, 45, 135, 300, 300]);
  n.caida = false; await sincronizar(); igual(n.espera / 1000, 300, 'cada 5 minutos');
  n.caida = true; await sincronizar(); igual(n.espera / 1000, 5);
});
conNube('si la respuesta se pierde, repetir no daña nada', async (n) => {
  const g = crearGlobo({ nombre: 'A' }); await estrenar(); await abrirEnB(); await usarDispositivo('A');
  n.seCorta = true; atender(buscarGlobo(g.id), 'Una'); igual(await sincronizar(), false);
  n.seCorta = false; igual(await sincronizar(), true);
  await igualesEnLosDos(); igual(estado.acciones.length, 1);
});
conNube('la primera subida cortada se repite completa', async (n) => {
  crearGlobo({ nombre: 'A' }); crearGlobo({ nombre: 'B' });
  await almacen.terminar();
  n.caida = true; AlmacenSincronizado.vincular(YO, true); igual(await sincronizar(), false);
  n.caida = false;
  await usarDispositivo('A'); await sincronizar();
  igual([estado.globos.length, (await n.bajar()).globos.length], [2, 2]);
});
conNube('lo que cambia mientras se sincroniza no se pisa y queda para la próxima', async (n) => {
  const g = crearGlobo({ nombre: 'A' }); await estrenar();
  crearAccion(g, 'uno');
  n.alSubir = async () => { n.alSubir = null; editarTarea('uno', { titulo: 'dos' }); crearAccion(estado.globos[0], 'tres'); };
  await sincronizar();
  igual([estado.acciones.map((a) => a.titulo), pendientes()], [['dos', 'tres'], 2]);
  await sincronizar();
  igual([(await n.bajar()).acciones.map((a) => a.titulo).sort(), pendientes()], [['dos', 'tres'], 0]);
});
conNube('lo pendiente que dejó la fase 2 se sube completo', async (n) => {
  const g = crearGlobo({ nombre: 'A' }); crearAccion(g, 'Vieja'); await estrenar();
  editarTarea('Vieja', { titulo: 'Cambiada' }); editarGlobo(g, { nombre: 'Otro', material: 'vidrio' }); await almacen.terminar();
  const v = AlmacenSincronizado.vinculo();         // así lo guardaba: solo el turno, sin campos ni versiones
  v.porSubir = { ['acciones/' + estado.acciones[0].id]: 7, ['globos/' + g.id]: 8 }; delete v.cursor;
  AlmacenLocal._escribir('nube', v);
  await usarDispositivo('A');
  const d = await n.bajar();
  igual([d.acciones[0].titulo, d.globos[0].nombre, d.versiones.map((x) => x.material), pendientes()], ['Cambiada', 'Otro', ['vidrio'], 0]);
});

grupo('Sincronización: conflictos');
conNube('dos campos distintos de lo mismo: quedan los dos cambios', async (n) => {
  crearAccion(crearGlobo({ nombre: 'A' }), 'Una'); await estrenar(); await abrirEnB();
  await sinRed(n, 'B', () => { editarTarea('Una', { nota: 'de B' }); editarGlobo(globoLlamado('A'), { peso: 5 }); });
  minutos(5);
  await usarDispositivo('A'); editarTarea('Una', { titulo: 'Dos' }); editarGlobo(globoLlamado('A'), { nombre: 'Nuevo' });
  await igualesEnLosDos();
  igual([estado.acciones.map((a) => [a.titulo, a.nota]), estado.globos.map((g) => [g.nombre, g.peso])], [[['Dos', 'de B']], [['Nuevo', 5]]]);
});
conNube('el mismo campo: gana el último que lo cambió, no el último que lo subió', async (n) => {
  crearAccion(crearGlobo({ nombre: 'A' }), 'Una'); await estrenar(); await abrirEnB();
  await sinRed(n, 'B', () => editarTarea('Una', { titulo: 'primero, en B' }));
  minutos(5);
  await usarDispositivo('A'); editarTarea('Una', { titulo: 'después, en A' }); await sincronizar();
  minutos(5);
  await igualesEnLosDos(); igual(estado.acciones[0].titulo, 'después, en A');
});
conNube('un reloj adelantado no gana: cuenta la hora del servidor', async (n) => {
  const tresDias = 3 * 86400000, poner = (ms) => { relojDePruebas += ms - n.adelanto; n.adelanto = ms; };
  crearAccion(crearGlobo({ nombre: 'A' }), 'Una'); await estrenar(); await abrirEnB();
  poner(tresDias); await sincronizar();
  await sinRed(n, 'B', () => editarTarea('Una', { titulo: 'primero, en B' }));
  poner(0); minutos(5);
  await usarDispositivo('A'); editarTarea('Una', { titulo: 'después, en A' }); await sincronizar();
  minutos(5); poner(tresDias); await usarDispositivo('B'); igual(tareaLlamada('después, en A') !== undefined, true, 'en B');
  poner(0); await ponerAlDia(); igual(estado.acciones[0].titulo, 'después, en A');      // no se comparan los días que B vivió de más
});
conNube('con la red lenta, el segundo cambio de un mismo dispositivo le gana al primero', async (n) => {
  crearAccion(crearGlobo({ nombre: 'A' }), 'Una'); await estrenar();
  const rapida = nube.sincronizar;
  editarTarea('Una', { nota: 'uno' });
  nube.sincronizar = async (...x) => { relojDePruebas += 4000; editarTarea('Una', { nota: 'dos' }); relojDePruebas += 4000; const r = await rapida(...x); relojDePruebas += 9000; return r; };
  await sincronizar(); nube.sincronizar = rapida;
  await sincronizar(); igual([tareaLlamada('Una').nota, (await n.bajar()).acciones[0].nota, pendientes()], ['dos', 'dos', 0]);
});
conNube('completar en uno y desmarcar en otro: gana el último', async (n) => {
  const g = crearGlobo({ nombre: 'A' }); atender(g, 'Una'); crearAccion(g, 'Dos');
  await estrenar(); await abrirEnB();
  await sinRed(n, 'B', () => { descompletarAccion(tareaLlamada('Una')); completarAccion(tareaLlamada('Dos')); });
  minutos(5);
  await usarDispositivo('A'); completarAccion(tareaLlamada('Dos')); await almacen.terminar(); minutos(1); descompletarAccion(tareaLlamada('Dos'));
  await igualesEnLosDos();
  igual([tareaLlamada('Una'), tareaLlamada('Dos')].map((a) => [a.estado, a.completadaEn, a.diaLocal]), [['pendiente', null, null], ['pendiente', null, null]]);
});
conNube('editar en uno y quitar en otro: gana quitar, aunque la edición sea posterior', async (n) => {
  crearAccion(crearGlobo({ nombre: 'A' }), 'Una'); await estrenar(); await abrirEnB();
  await usarDispositivo('A'); quitarAccion(tareaLlamada('Una')); await sincronizar();
  minutos(5);
  await sinRed(n, 'B', () => { igual(estado.acciones.length, 1, 'B aún la tiene'); editarTarea('Una', { titulo: 'Editada' }); });
  await igualesEnLosDos(); igual(estado.acciones, []);
});
conNube('un globo eliminado se va de los dos, con lo suyo, aunque el otro lo haya cambiado después', async (n) => {
  atender(crearGlobo({ nombre: 'A' }), 'Una'); crearGlobo({ nombre: 'Queda' }); await estrenar(); await abrirEnB();
  await usarDispositivo('A'); eliminarGlobo(globoLlamado('A')); await sincronizar(); igual(pendientes(), 0);
  minutos(5);
  await sinRed(n, 'B', () => { const g = globoLlamado('A'); editarGlobo(g, { nombre: 'Editado' }); atender(g, 'Dos'); });
  await igualesEnLosDos();
  igual([estado.globos.map((g) => g.nombre), estado.acciones, (await n.bajar()).acciones], [['Queda'], [], []]);
  crearGlobo({ nombre: 'A' }); await igualesEnLosDos(); igual(estado.globos.length, 2, 'el nombre quedó libre');
});
conNube('eliminar sin red también llega, y un globo que nunca se subió no deja rastro', async (n) => {
  crearGlobo({ nombre: 'A' }); await estrenar(); await abrirEnB();
  await sinRed(n, 'A', () => { eliminarGlobo(globoLlamado('A')); const g = crearGlobo({ nombre: 'Error' }); atender(g); eliminarGlobo(g); });
  await igualesEnLosDos();
  igual([estado.globos, estado.acciones, (await n.bajar()).globos], [[], [], []]);
});
conNube('eliminar un racimo en uno y meterle un globo en el otro: ese globo se queda, fuera del racimo', async (n) => {
  for (const nombre of ['P', 'H']) { crearGlobo({ nombre: nombre }); minutos(1); }
  await estrenar(); await abrirEnB();
  await sinRed(n, 'B', () => { editarGlobo(globoLlamado('H'), { padreId: globoLlamado('P').id }); crearGlobo({ nombre: 'Nuevo', padreId: globoLlamado('P').id }); });
  minutos(5);
  await usarDispositivo('A'); eliminarGlobo(globoLlamado('P')); await sincronizar();
  await igualesEnLosDos();
  igual(estado.globos.map((g) => [g.nombre, g.padreId, estaEnEscena(g)]).sort(), [['H', null, true], ['Nuevo', null, true]]);
});
conNube('eliminar del historial una tarea de otro día rehace la altura en los dos', async () => {
  crearAccion(crearGlobo({ nombre: 'A', periodicidadX: 1 }), 'Una'); await estrenar(); await abrirEnB();
  await usarDispositivo('A'); pasarDias(3); completarAccion(tareaLlamada('Una')); fijarMotivo(estado.globos[0].id, hoy(), 'olvido'); await sincronizar();
  pasarDias(3); await igualesEnLosDos(); const con = estado.globos[0].altura;
  await usarDispositivo('A'); quitarAccion(tareaLlamada('Una'));
  await igualesEnLosDos();
  igual([estado.acciones, estado.motivos, estado.rescates, estado.globos[0].altura > con], [[], [], [], true]);
});
conNube('soltar en uno y completar una tarea en el otro: queda soltado, con la tarea en su historial', async (n) => {
  crearAccion(crearGlobo({ nombre: 'A' }), 'Una'); await estrenar(); await abrirEnB();
  await sinRed(n, 'B', () => { pasarDias(1); completarAccion(tareaLlamada('Una')); });
  relojDePruebas -= 86400000;
  await usarDispositivo('A'); soltarGlobo(globoLlamado('A')); await sincronizar();
  pasarDias(2);
  await igualesEnLosDos();
  igual([globoLlamado('A').estadoGlobo, tareaLlamada('Una').estado], ['soltado', 'completada']);
});
conNube('cambiar el padre en los dos: gana el último', async (n) => {
  for (const nombre of ['P1', 'P2', 'H']) { crearGlobo({ nombre: nombre }); minutos(1); }
  await estrenar(); await abrirEnB();
  await sinRed(n, 'B', () => editarGlobo(globoLlamado('H'), { padreId: globoLlamado('P1').id }));
  minutos(5);
  await usarDispositivo('A'); editarGlobo(globoLlamado('H'), { padreId: globoLlamado('P2').id });
  await igualesEnLosDos(); igual(globoLlamado('H').padreId, globoLlamado('P2').id);
});
conNube('si entre los dos arman un tercer nivel, el de más abajo sale del racimo y nada se atasca', async (n) => {
  for (const nombre of ['Abuelo', 'Padre', 'Hijo']) { crearGlobo({ nombre: nombre }); minutos(1); }
  await estrenar(); await abrirEnB();
  await sinRed(n, 'B', () => editarGlobo(globoLlamado('Hijo'), { padreId: globoLlamado('Padre').id }));
  await usarDispositivo('A'); editarGlobo(globoLlamado('Padre'), { padreId: globoLlamado('Abuelo').id });
  await igualesEnLosDos();
  igual([globoLlamado('Hijo').padreId, globoLlamado('Padre').padreId === globoLlamado('Abuelo').id, estado.globos.every(estaEnEscena)], [null, true, true]);
});
conNube('la misma tarea que se repite, completada en los dos: la siguiente aparece una sola vez', async (n) => {
  crearAccion(crearGlobo({ nombre: 'A' }), 'Diaria', { cada: 1, unidad: 'dia' }); await estrenar(); await abrirEnB();
  for (const ultimo of ['A', 'B']) {
    await sinRed(n, ultimo === 'A' ? 'B' : 'A', () => completarAccion(estado.acciones.find((a) => a.estado === 'pendiente')));
    minutos(5);
    await sinRed(n, ultimo, () => completarAccion(estado.acciones.find((a) => a.estado === 'pendiente')));
    await igualesEnLosDos(ultimo);
    const hecha = estado.acciones.filter((a) => a.estado === 'completada').pop(), quedan = estado.acciones.filter((a) => a.estado === 'pendiente');
    igual([quedan.length, quedan[0].id === hecha.siguienteId], [1, true], ultimo);
    pasarDias(1);
  }
});
conNube('el motivo de un rescate: gana lo último, responder o deshacer', async (n) => {
  crearAccion(globoEnAltura(0.6, { nombre: 'A' }), 'Una'); await estrenar(); await abrirEnB();
  await usarDispositivo('A');
  completarAccion(tareaLlamada('Una')); fijarMotivo(estado.globos[0].id, hoy(), 'olvido'); await sincronizar();
  minutos(5); descompletarAccion(tareaLlamada('Una')); await sincronizar();
  await igualesEnLosDos(); igual(estado.motivos, []);
  minutos(5); completarAccion(tareaLlamada('Una')); fijarMotivo(estado.globos[0].id, hoy(), 'evitacion');
  await igualesEnLosDos(); igual([estado.motivos.map((m) => m.motivo), estado.globos[0].rescate.motivo], [['evitacion'], 'evitacion']);
});
conNube('la historia se mezcla por días: el material de un día no borra el ritmo de otro', async (n) => {
  crearGlobo({ nombre: 'A', periodicidadX: 1 }); await estrenar(); await abrirEnB();
  pasarDias(3); await sinRed(n, 'B', () => editarGlobo(globoLlamado('A'), { material: 'vidrio' }));
  await usarDispositivo('A'); pasarDias(2); editarGlobo(globoLlamado('A'), { periodicidadX: 3 }); await sincronizar();
  pasarDias(4);
  await igualesEnLosDos();
  igual(globoLlamado('A').versiones.map((v) => [v.desde, v.material, v.periodicidadX]), [['2026-03-01', 'caucho', 1], ['2026-03-04', 'vidrio', 1], ['2026-03-06', 'vidrio', 3]]);
});
conNube('un reloj que no se corrige no gana para siempre: los días futuros no llegan de otro', async () => {
  crearGlobo({ nombre: 'A', periodicidadX: 1 }); await estrenar(); await abrirEnB();
  relojDePruebas += 3 * 86400000; await usarDispositivo('B'); await sincronizar();        // B cree que es el 4 de marzo
  relojDePruebas -= 3 * 86400000; await usarDispositivo('A'); await sincronizar();
  igual([hoy(), globoLlamado('A').ultimoRecalculo, Object.keys(globoLlamado('A').diario)], ['2026-03-01', '2026-03-01', ['2026-03-01']]);
});

/* Dos vidas al azar a la vez, con y sin red. Al final los dos deben decir lo mismo. */
for (const [semilla, extras] of [3, 14, 25, 36, 47, 58].map((s) => [s]).concat([3, 14, 25, 36, 47, 58].map((s) => [s, ['eliminar', 'borrarHecha', 'borrarHecha', 'crear']]))) {
  conNube('dos dispositivos al azar (' + semilla + (extras ? ', eliminando' : '') + ') terminan iguales', async (n) => {
    let s = semilla;
    const azar = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    vivir(semilla, 8); await estrenar(); await abrirEnB();
    for (let ronda = 0; ronda < 10; ronda++) {
      const inicio = relojDePruebas, turnos = azar() < 0.5 ? ['A', 'B'] : ['B', 'A'];
      let fin = inicio;
      for (const d of turnos) {                    // los dos viven los mismos días, cada uno por su lado
        relojDePruebas = inicio + Math.floor(azar() * 3600000);
        await sinRed(n, d, () => vivir(Math.floor(azar() * 1e6), 1 + Math.floor(azar() * 3), null, extras));
        fin = Math.max(fin, relojDePruebas);
      }
      relojDePruebas = fin;                        // y al final se conectan los dos, uno, o ninguno
      for (const d of turnos) if (azar() < 0.5) { await usarDispositivo(d); await sincronizar(); }
      if (azar() < 0.4) await igualesEnLosDos('ronda ' + ronda);
    }
    await igualesEnLosDos('al final');
    const antes = fotoCompleta(); rebobinarTodo(); igual(fotoCompleta(), antes, 'rebobinar no cambia nada');
  });
}

grupo('Sincronización: la cuenta');
conNube('una sesión de otra cuenta no sube ni baja nada', async (n) => {
  crearGlobo({ nombre: 'Mío' }); await estrenar();
  n.usuario = { id: '22222222-2222-2222-2222-222222222222', correo: 'otra@ejemplo.com' };
  crearGlobo({ nombre: 'Otro' });
  igual(await sincronizar(), false);
  const llamadas = n.llamadas;
  await usarDispositivo('A');
  igual([AlmacenSincronizado.porElegir(), estado.globos.length, n.llamadas], [true, 2, llamadas]);
});
conNube('sin sesión se sigue trabajando con la copia local', async (n) => {
  crearGlobo({ nombre: 'A' }); await estrenar();
  n.usuario = null;
  await usarDispositivo('A');
  crearGlobo({ nombre: 'B' });
  igual([await sincronizar(), AlmacenSincronizado.problema.sinSesion, estado.globos.length, pendientes() > 0], [false, true, 2, true]);
  n.usuario = YO;
  await usarDispositivo('A');
  igual([estado.globos.length, (await n.bajar()).globos.length], [2, 2]);
});
conNube('quedarse con los de la nube rehace las alturas desde los hechos', async (n) => {
  crearAccion(crearGlobo({ nombre: 'A', periodicidadX: 1 }), 'Una'); await estrenar(); await abrirEnB(); await usarDispositivo('A');
  pasarDias(4); await sincronizar(); const buena = globoLlamado('A').altura;
  const datos = deLaNube(await n.bajar());
  datos.calculos[0].altura = 0.99;                  // una altura mal calculada por otro no manda
  await usarDispositivo('C');
  igual(await AlmacenSincronizado.quedarseConLaNube(YO, datos), true);
  igual([globoLlamado('A').altura, AlmacenSincronizado.vinculado()], [buena, true]);
});
conNube('importar una copia con la sesión iniciada reemplaza la nube y llega al otro', async (n) => {
  crearAccion(crearGlobo({ nombre: 'Primero' }), 'Una'); await estrenar(); await abrirEnB(); await usarDispositivo('A');
  const copia = JSON.parse(JSON.stringify(datosDeCopia()));
  crearGlobo({ nombre: 'De más' }); quitarAccion(tareaLlamada('Una')); editarGlobo(globoLlamado('Primero'), { nombre: 'Cambiado' });
  await igualesEnLosDos(); igual(estado.globos.length, 2);
  await sinRed(n, 'B', () => { crearAccion(globoLlamado('De más'), 'Tardía'); crearGlobo({ nombre: 'Hijo tardío', padreId: globoLlamado('De más').id }); });
  minutos(5);
  await usarDispositivo('A'); await almacen.reemplazarTodo(copia);
  await igualesEnLosDos();
  igual([estado.globos.map((g) => [g.nombre, estaEnEscena(g)]).sort(), estado.acciones.map((a) => a.titulo)], [[['Hijo tardío', true], ['Primero', true]], ['Una']]);
});
