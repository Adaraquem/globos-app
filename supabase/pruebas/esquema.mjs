// GLOBOS — supabase/pruebas/esquema.mjs
// Prueba las migraciones en un Postgres de verdad (PGlite), sin Docker ni cuenta de
// Supabase, usando el mismo código de la app. Además corre las pruebas de sincronización
// de la app (pruebas/06-sincronizacion.js) contra ese Postgres, en vez de la nube de mentira.
//   cd supabase/pruebas && npm ci && npm test
//   node esquema.mjs esquema 1/2      solo la primera parte, y de esa, la mitad
//   node esquema.mjs app 1/4          solo la segunda, y de esa, la primera cuarta parte
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import vm from 'node:vm';

const raiz = new URL('../../', import.meta.url), leer = (ruta) => readFileSync(new URL(ruta, raiz), 'utf8');

/* --- Lo que Supabase ya trae puesto: papeles, auth.users, auth.uid() y sus permisos por defecto --- */
const PREPARACION = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;
const [parte, trozo] = process.argv.slice(2), [cual, de] = trozo ? trozo.split('/').map(Number) : [1, 1];
const MIGRACIONES = readdirSync(new URL('supabase/migrations/', raiz)).sort();
const db = new PGlite();
await db.exec(PREPARACION);
for (const archivo of MIGRACIONES) await db.exec(leer('supabase/migrations/' + archivo));
// Las pruebas de la app viven en marzo de 2026: con "prueba.hora" puesta, el servidor también.
const [{ codigo }] = (await db.query(`select pg_get_functiondef('public.sincronizar'::regproc) as codigo`)).rows, RELOJ = 'extract(epoch from clock_timestamp()) * 1000';
if (!codigo.includes(RELOJ)) throw new Error('sincronizar() ya no mira el reloj así: ' + RELOJ);
await db.exec(codigo.replace(RELOJ, `coalesce(nullif(current_setting('prueba.hora', true), '')::numeric, ${RELOJ})`));

const [YO, OTRO, EXTRANO, SIN_CONFIRMAR] = [1, 2, 3, 4].map((n) => String(n).repeat(8) + '-0000-4000-8000-000000000000');
await db.query(`insert into auth.users values ($1, 'Yo@ejemplo.com', now()), ($2, 'otro@ejemplo.com', now()), ($3, 'extrano@ejemplo.com', now()), ($4, 'pendiente@ejemplo.com', null)`, [YO, OTRO, EXTRANO, SIN_CONFIRMAR]);
await db.exec(`insert into privado.cuentas_permitidas values ('yo@ejemplo.com'), ('otro@ejemplo.com'), ('pendiente@ejemplo.com')`);

// Una petición, como las hace la API: una transacción con el papel y la sesión puestos.
function como(quien, sql, valores) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${quien ? 'authenticated' : 'anon'}`);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [quien ? JSON.stringify({ sub: quien, role: 'authenticated' }) : '']);
    return (await tx.query(sql, valores)).rows;
  });
}
const bajar = async (quien) => (await como(quien, 'select public.bajar_todo() as x'))[0].x;
async function sincronizar(quien, cambios, { reemplazar = false, desde = 0, hora = '' } = {}) {
  return (await como(quien, `select public.sincronizar($1::jsonb, $2, $3, $4) as x from set_config('prueba.hora', $5, true)`, [JSON.stringify(cambios), 'prueba', desde, reemplazar, String(hora)]))[0].x;
}
// Lo mismo que pide nube.sincronizar() en js/02b-nube.js, como lo escribe la API
const eliminarGlobos = (quien, ids) => como(quien, 'update public.globos set borrado_en = now() where id = any($1) and borrado_en is null returning id', [ids]);
const subir = (quien, cambios, reemplazar = false) => sincronizar(quien, cambios, { reemplazar });

/* --- La app, sin pantalla --- */
const lineas = [], resumen = {};
const documento = { getElementById: (id) => (id === 'resumen' ? resumen : { appendChild: (el) => lineas.push(el) }), createElement: () => ({}) };
const app = vm.createContext({ console: { warn() {}, log: console.log }, document: documento, setTimeout, clearTimeout, Intl, AbortSignal });
vm.runInContext('var window = globalThis; window.addEventListener = () => {}; var location = { protocol: "file:" };', app);
for (const ruta of ['pruebas/00-antes.js', 'js/01-configuracion.js', 'js/02-almacenamiento.js', 'js/02b-nube.js', 'js/02c-sincronizacion.js', 'js/03-estado.js', 'js/04-mecanica.js', 'pruebas/01-arnes.js']) {
  vm.runInContext(leer(ruta), app, { filename: ruta });
}
const enApp = async (codigo) => JSON.parse(await vm.runInContext('(async () => JSON.stringify(await (async () => {' + codigo + '})()))()', app));
const vida = (semilla, dias) => enApp(`await empezar(); vivir(${semilla}, ${dias}); await almacen.terminar(); return armarCambios(todoPorSubir());`);

/* --- Pruebas --- */
let bien = 0, mal = 0, vistas = 0;
async function prueba(nombre, funcion) {
  if (vistas++ % de !== cual - 1) return;
  try { await funcion(); bien++; console.log('BIEN  ' + nombre); }
  catch (error) { mal++; console.log('MAL   ' + nombre + '\n      ' + (error.message || error)); }
}
function igual(real, esperado, que = '') {
  if (!isDeepStrictEqual(real, esperado)) throw new Error(que + ' esperaba ' + JSON.stringify(esperado)?.slice(0, 400) + ' y salió ' + JSON.stringify(real)?.slice(0, 400));
}
async function falla(promesa, patron) {
  let error = null;
  try { await promesa; } catch (e) { error = e; }
  if (!error) throw new Error('debía fallar y no falló');
  if (!patron.test(error.message)) throw new Error('falló por otra cosa: ' + error.message);
}
const vacio = () => ({ globos: [], versiones: [], acciones: [], motivos: [], calculos: [], rescates: [], bitacora: [], ajustes: null, quitados: {} });
// Una fila que llega dice qué columnas cambiaron y a qué hora. Si no se dice, todas y ahora.
const conHoras = (fila, horas) => ({ ...fila, cambios_en: horas || Object.fromEntries(Object.keys(fila).filter((c) => c !== 'id').map((c) => [c, Date.now()])) });
const globo = (id, mas, horas) => conHoras({ id, nombre: id, color: '#FF4D4D', peso: 3, material: 'caucho', periodicidad_n: 1, periodicidad_x: 7, padre_id: null, compensacion: 50, nota_proposito: '', estado: 'activo', creado_dia: '2026-03-01', soltado_dia: null, base: {}, ...mas }, horas);
const accion = (id, globoId, mas, horas) => conHoras({ id, globo_id: globoId, titulo: id, nota: '', estado: 'pendiente', creada_en: '2026-03-01T15:00:00Z', ...mas }, horas);
const version = (globoId, desde, mas, horas) => conHoras({ globo_id: globoId, desde, peso: 1, material: 'caucho', periodicidad_n: 1, periodicidad_x: 7, padre_id: null, compensacion: 50, estado: 'activo', gracia_desde: desde, en_escena: true, participa: true, participo: null, ...mas }, horas);
const TABLAS = (await db.query(`select tablename from pg_tables where schemaname = 'public' order by 1`)).rows.map((f) => f.tablename);

if (parte !== 'app') {
await prueba('todas las tablas tienen seguridad por fila y una política', async () => {
  const filas = (await db.query(`select c.relname, c.relrowsecurity as rls, (select count(*)::int from pg_policy p where p.polrelid = c.oid) as politicas from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1`)).rows;
  igual(filas, TABLAS.map((relname) => ({ relname, rls: true, politicas: 1 }))); igual(TABLAS.length, 8);
});
await prueba('sin sesión no se puede nada', async () => {
  for (const tabla of TABLAS) await falla(como(null, `select * from public.${tabla}`), /permission denied/);
  await falla(bajar(null), /permission denied/); await falla(subir(null, vacio()), /permission denied/);
});
await prueba('una vida entera sube y baja idéntica', async () => {
  for (const semilla of [21, 99, 7]) {
    const cambios = await vida(semilla, 60);
    await subir(YO, cambios, true);
    const [antes, despues] = await enApp(`
      const ordenar = (d) => { for (const t of ['globos', 'calculos', 'acciones', 'motivos', 'rescates']) d[t].sort((a, b) => (a.id < b.id ? -1 : 1)); return d; };
      const local = {}; for (const t of ['globos', 'calculos', 'acciones', 'motivos', 'rescates', 'ajustes']) local[t] = AlmacenLocal._leer(t, []);
      const bajado = ordenar(deLaNube(${JSON.stringify(await bajar(YO))}));
      const canon = (x) => { if (!x || typeof x !== 'object') return x; if (Array.isArray(x)) return x.map(canon); const s = {}; for (const k of Object.keys(x).sort()) if (x[k] !== null && x[k] !== undefined) s[k] = canon(x[k]); return s; };
      return [canon(ordenar(local)), canon(bajado)];`);
    for (const tabla in antes) igual(despues[tabla], antes[tabla], `semilla ${semilla}, ${tabla}:`);
    if (!antes.rescates.length || !antes.motivos.length || !antes.acciones.some((a) => a.repite)) throw new Error('la vida ' + semilla + ' no ejercita todo');
  }
});
await prueba('repetir una subida da lo mismo', async () => {
  const cambios = await vida(5, 30);
  await subir(YO, cambios, true);
  const limpio = async () => JSON.parse(JSON.stringify(await bajar(YO)), (k, v) => (['actualizado_en', 'creado_en', 'revision', 'cambios_en'].includes(k) ? undefined : v));
  const antes = await limpio();
  await subir(YO, cambios); igual(await limpio(), antes);
});
await prueba('la bitácora baja completa aunque pase de 1000 filas', async () => {
  const bitacora = Array.from({ length: 2500 }, (_, i) => ({ globo_id: 'g1', dia: new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), altura: 0.123 }));
  await subir(YO, { ...vacio(), globos: [globo('g1')], bitacora }, true);
  igual((await bajar(YO)).bitacora.length, 2500);
});
await prueba('cada cuenta ve solo lo suyo, aunque los identificadores se repitan', async () => {
  await subir(YO, { ...vacio(), globos: [globo('g1', { nombre: 'Mío' })] }, true);
  await subir(OTRO, { ...vacio(), globos: [globo('g1', { nombre: 'Ajeno', usuario_id: YO })] }, true);     // el dueño que diga el paquete no cuenta
  igual((await bajar(YO)).globos.map((g) => g.nombre), ['Mío']); igual((await bajar(OTRO)).globos.map((g) => g.nombre), ['Ajeno']);
  igual(await como(OTRO, `update public.globos set nombre = 'x' where usuario_id = $1 returning id`, [YO]), []);
  await falla(como(OTRO, `update public.globos set usuario_id = $1`, [YO]), /row-level security/);
  await falla(como(OTRO, `insert into public.ajustes_usuario (usuario_id, parametros, historial_parametros, zona_horaria, hora_de_corte) values ($1, '{}', '[]', 'x', 0)`, [YO]), /row-level security/);
});
await prueba('una cuenta que no está en la lista no entra', async () => {
  for (const quien of [EXTRANO, SIN_CONFIRMAR]) {
    await falla(bajar(quien), /cuenta_no_permitida/); await falla(subir(quien, vacio()), /cuenta_no_permitida/);
    await falla(como(quien, `insert into public.ajustes_usuario (parametros, historial_parametros, zona_horaria, hora_de_corte) values ('{}', '[]', 'x', 0)`), /row-level security/);
  }
});
await prueba('nadie borra de verdad ni lee la lista de cuentas', async () => {
  for (const tabla of TABLAS) { await falla(como(YO, `delete from public.${tabla}`), /permission denied/); await falla(como(YO, `truncate public.${tabla}`), /permission denied/); }
  await falla(como(YO, 'select * from privado.cuentas_permitidas'), /permission denied/);
  await falla(como(EXTRANO, `insert into privado.cuentas_permitidas values ('extrano@ejemplo.com')`), /permission denied/);
});
await prueba('borrar gana: una tarea quitada no revive, salvo al reemplazar todo', async () => {
  const paquete = { ...vacio(), globos: [globo('g1')], acciones: [accion('a1', 'g1')] };
  await subir(YO, paquete, true);
  await subir(YO, { ...vacio(), quitados: { acciones: [{ id: 'a1' }] } }); igual((await bajar(YO)).acciones, []);
  await subir(YO, paquete); igual((await bajar(YO)).acciones, [], 'al volver a subirla');
  await subir(YO, paquete, true); igual((await bajar(YO)).acciones.length, 1);
});
await prueba('un globo eliminado no baja, no revive, y lo que tenía adentro sale del racimo', async () => {
  const paquete = { ...vacio(), globos: [globo('p'), globo('h', { padre_id: 'p' })], acciones: [accion('a1', 'p'), accion('a2', 'h')] };
  await subir(OTRO, paquete, true); await subir(YO, paquete, true);
  igual((await eliminarGlobos(YO, ['p', 'no-existe'])).map((f) => f.id), ['p']);
  await subir(YO, { ...vacio(), globos: [globo('p', { nombre: 'Editado' })], acciones: [accion('a3', 'p')] });      // otro dispositivo que no se había enterado
  const t = await bajar(YO);
  igual([t.globos.map((g) => [g.id, g.padre_id]), t.acciones.map((a) => a.id)], [[['h', null]], ['a2']]);
  igual((await bajar(OTRO)).globos.length, 2, 'la otra cuenta'); igual(await eliminarGlobos(EXTRANO, ['p', 'h']), []);
});
await prueba('reemplazar todo retira lo anterior con todo lo suyo', async () => {
  const dia = '2026-03-01';
  await subir(YO, { ...vacio(), globos: [globo('g1')], versiones: [version('g1', dia)], acciones: [accion('a1', 'g1')], motivos: [conHoras({ globo_id: 'g1', iniciado_dia: dia, motivo: 'olvido' })], bitacora: [{ globo_id: 'g1', dia, altura: 0 }] }, true);
  await subir(YO, { ...vacio(), globos: [globo('g2')] }, true);
  const t = await bajar(YO);
  igual([t.globos.map((g) => g.id), t.versiones, t.acciones, t.motivos, t.bitacora], [['g2'], [], [], [], []]);
});
await prueba('no más de dos niveles: al mezclar, el de más abajo sale del racimo; nada se atasca', async () => {
  await falla(subir(YO, { ...vacio(), globos: [globo('c', { padre_id: 'b' }), globo('b', { padre_id: 'a' }), globo('a')] }, true), /tercer nivel/);
  await subir(YO, { ...vacio(), globos: [globo('c', { padre_id: 'b' }), globo('b')] }, true);
  const padres = async () => Object.fromEntries((await bajar(YO)).globos.map((g) => [g.id, g.padre_id]));
  await subir(YO, { ...vacio(), globos: [globo('a'), globo('b', { padre_id: 'a' })] }); igual(await padres(), { a: null, b: 'a', c: null });
  await subir(YO, { ...vacio(), globos: [globo('a'), globo('b', { padre_id: 'a' })] }, true);     // c ya no está
  await subir(YO, { ...vacio(), globos: [globo('d', { padre_id: 'c' })] }); igual(await padres(), { a: null, b: 'a', d: null }, 'su padre ya no está');
  await falla(subir(YO, { ...vacio(), globos: [globo('z', { padre_id: 'no-existe' })] }), /foreign key/);
  await falla(como(YO, `update public.globos set padre_id = 'b' where id = 'd'`), /tercer nivel/);      // por fuera de la función también se cuida
});
await prueba('campo por campo gana el último que cambió, no el último que llegó', async () => {
  const t = Date.now() - 60000, tarea = async () => (({ titulo, nota, estado }) => [titulo, nota, estado])((await bajar(YO)).acciones[0]);
  const base = { titulo: t, nota: t, estado: t, globo_id: t, creada_en: t };
  await subir(YO, { ...vacio(), globos: [globo('g1')], acciones: [accion('a1', 'g1', {}, base)] }, true);
  await subir(YO, { ...vacio(), acciones: [accion('a1', 'g1', { titulo: 'segundo', nota: 'no cuenta' }, { titulo: t + 2000 })] }); igual(await tarea(), ['segundo', '', 'pendiente']);
  await subir(YO, { ...vacio(), acciones: [accion('a1', 'g1', { titulo: 'primero', nota: 'sí', estado: 'completada' }, { titulo: t + 1000, nota: t + 1000, estado: t + 1000 })] });
  igual(await tarea(), ['segundo', 'sí', 'completada']);
});
await prueba('nada viene del futuro, y el servidor dice qué hora es', async () => {
  const mandar = (titulo, hora) => subir(YO, { ...vacio(), acciones: [accion('a1', 'g1', { titulo }, { titulo: hora })] });
  await subir(YO, { ...vacio(), globos: [globo('g1')], acciones: [accion('a1', 'g1')] }, true);
  await mandar('del futuro', Date.now() + 3 * 86400000); const r = await mandar('después', Date.now() + 50);
  igual([(await bajar(YO)).acciones[0].titulo, Math.abs(r.ahora - Date.now()) < 5000], ['después', true]);
});
await prueba('solo baja lo que cambió desde la última vez, también lo borrado', async () => {
  const ids = (r) => [r.globos.map((g) => g.id), r.acciones.map((a) => [a.id, !!a.borrado_en]), r.versiones.length, r.ajustes];
  await subir(YO, { ...vacio(), globos: [globo('g1'), globo('g2')], versiones: [version('g1', '2026-03-01')], acciones: [accion('a1', 'g1'), accion('a2', 'g1')] }, true);
  const uno = await sincronizar(YO, vacio());
  igual(ids(await sincronizar(YO, vacio(), { desde: uno.revision })), [[], [], 0, null], 'sin cambios');
  await subir(YO, { ...vacio(), globos: [globo('g2')], quitados: { acciones: [{ id: 'a1' }] } });
  const dos = await sincronizar(YO, vacio(), { desde: uno.revision }); igual(ids(dos), [['g2'], [['a1', true]], 0, null]);
  await db.query(`update public.globos set nombre = 'a mano' where usuario_id = $1 and id = 'g1'`, [YO]);      // desde el panel de Supabase
  igual((await sincronizar(YO, vacio(), { desde: dos.revision })).globos.map((g) => g.nombre), ['a mano']);
  igual(ids(await sincronizar(OTRO, vacio(), { desde: uno.revision })), [[], [], 0, null], 'la otra cuenta');
});
await prueba('la historia de un globo arrastra lo que un día no se decidió', async () => {
  const t = Date.now() - 60000;
  await subir(YO, { ...vacio(), globos: [globo('g1')], versiones: [version('g1', '2026-03-01')] }, true);
  await subir(YO, { ...vacio(), versiones: [version('g1', '2026-03-10', { periodicidad_x: 3 }, { periodicidad_x: t })] });
  await subir(YO, { ...vacio(), versiones: [version('g1', '2026-03-05', { material: 'vidrio', participo: true }, { material: t, participo: t })] });     // llega tarde
  igual((await bajar(YO)).versiones.map((v) => [v.desde, v.material, v.periodicidad_x, v.participo]), [['2026-03-01', 'caucho', 7, null], ['2026-03-05', 'vidrio', 7, true], ['2026-03-10', 'vidrio', 3, null]]);
});
await prueba('la migración conserva lo que ya había en la nube', async () => {
  const viejo = new PGlite();
  await viejo.exec(PREPARACION);
  const [primera, ...resto] = MIGRACIONES;
  await viejo.exec(leer('supabase/migrations/' + primera));
  await viejo.exec(`insert into auth.users values ('${YO}', 'yo@ejemplo.com', now()); insert into privado.cuentas_permitidas values ('yo@ejemplo.com');`);
  const pedir = (sql, valores) => viejo.transaction(async (tx) => {
    await tx.exec('set local role authenticated'); await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: YO })]);
    return (await tx.query(sql, valores)).rows;
  });
  const cambios = await vida(5, 30);
  await pedir('select public.subir_cambios($1::jsonb, $2, true)', [JSON.stringify(cambios), 'fase2']);
  const sinNuevas = (x) => JSON.parse(JSON.stringify(x), (k, v) => (['revision', 'cambios_en', 'actualizado_en'].includes(k) ? undefined : v));
  const antes = sinNuevas((await pedir('select public.bajar_todo() as x'))[0].x);
  for (const archivo of resto) await viejo.exec(leer('supabase/migrations/' + archivo));
  igual(sinNuevas((await pedir('select public.bajar_todo() as x'))[0].x), antes);
  const todo = (await pedir('select public.sincronizar($1::jsonb, $2, 0) as x', [JSON.stringify(vacio()), 'fase3']))[0].x;
  igual([todo.globos.length, todo.versiones.length, todo.acciones.length, todo.bitacora.length], [antes.globos.length, antes.versiones.length, antes.acciones.length, antes.bitacora.length]);
});
await prueba('un paquete con algo mal no deja nada a medias', async () => {
  await subir(YO, { ...vacio(), globos: [globo('g1')] }, true);
  for (const malo of [{ nombre: 'x'.repeat(41) }, { nota_proposito: 'x'.repeat(601) }, { color: 'red;"><b>' }, { material: 'plomo' }, { id: '"><img>' }]) {
    await falla(subir(YO, { ...vacio(), globos: [globo('g2'), globo('g3', malo)] }, true), /check constraint/);
  }
  await falla(subir(YO, { ...vacio(), acciones: [accion('a1', 'g1', { titulo: 'x'.repeat(141) })] }), /check constraint/);
  igual((await bajar(YO)).globos.map((g) => g.id), ['g1']);
});
await prueba('admite tareas sin globo (la bandeja)', async () => {
  await subir(YO, { ...vacio(), acciones: [accion('a1', null)] }, true);
  igual((await bajar(YO)).acciones.map((a) => [a.id, a.globo_id]), [['a1', null]]);
});

}

/* --- Las pruebas de sincronización de la app, contra este Postgres --- */
if (parte !== 'esquema') {
  for (const ruta of ['pruebas/02-referencia.js', 'pruebas/03-mecanica.js', 'pruebas/04-datos.js', 'pruebas/05-historia.js']) vm.runInContext(leer(ruta), app, { filename: ruta });      // sus ayudas
  vm.runInContext('listaDePruebas.length = 0;', app);
  vm.runInContext(leer('pruebas/06-sincronizacion.js'), app, { filename: 'pruebas/06-sincronizacion.js' });
  vm.runInContext(`listaDePruebas.splice(0, listaDePruebas.length, ...listaDePruebas.filter((p) => p.nombre).filter((p, i) => i % ${de} === ${cual - 1}));`, app);
  let n = 0;
  app.crearServidorDeVerdad = (hora) => {           // una cuenta nueva para cada prueba
    const cuenta = String(++n).padStart(8, '0') + '-0000-4000-9000-000000000000';
    const lista = db.exec(`insert into auth.users values ('${cuenta}', 'prueba${n}@ejemplo.com', now()); insert into privado.cuentas_permitidas values ('prueba${n}@ejemplo.com');`);
    return {
      bajar: async () => { await lista; return bajar(cuenta); },
      sincronizar: async (cambios, dispositivo, desde, reemplazar) => {
        await lista;
        await eliminarGlobos(cuenta, cambios.quitados.globos.map((g) => g.id));
        return sincronizar(cuenta, cambios, { desde, reemplazar, hora: hora() });
      },
    };
  };
  vm.runInContext('crearServidor = crearServidorDeVerdad;', app);
  await vm.runInContext('correrPruebas()', app);
  for (const l of lineas) { if (l.className === 'bien') bien++; else mal++; console.log(l.textContent); }
}

console.log(mal ? `\n${mal} MAL, ${bien} bien` : `\nTODO BIEN: ${bien} pruebas`);
process.exit(mal ? 1 : 0);
