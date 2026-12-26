// GLOBOS — supabase/pruebas/esquema.mjs
// Prueba las migraciones en un Postgres de verdad (PGlite), sin Docker ni cuenta de
// Supabase, usando el mismo código de la app para subir y bajar.
//   cd supabase/pruebas && npm ci && npm test
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import vm from 'node:vm';

const raiz = new URL('../../', import.meta.url), leer = (ruta) => readFileSync(new URL(ruta, raiz), 'utf8');

/* --- Lo que Supabase ya trae puesto: papeles, auth.users, auth.uid() y sus permisos por defecto --- */
const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`);
for (const archivo of readdirSync(new URL('supabase/migrations/', raiz)).sort()) await db.exec(leer('supabase/migrations/' + archivo));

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
const subir = (quien, cambios, reemplazar = false) => como(quien, 'select public.subir_cambios($1::jsonb, $2, $3)', [JSON.stringify(cambios), 'prueba', reemplazar]);

/* --- La app, sin pantalla --- */
const app = vm.createContext({ console: { warn() {}, log: console.log }, setTimeout, clearTimeout, Intl, AbortSignal });
vm.runInContext('var window = globalThis; window.addEventListener = () => {}; var location = { protocol: "file:" };', app);
for (const ruta of ['pruebas/00-antes.js', 'js/01-configuracion.js', 'js/02-almacenamiento.js', 'js/02b-nube.js', 'js/02c-sincronizacion.js', 'js/03-estado.js', 'js/04-mecanica.js', 'pruebas/01-arnes.js']) {
  vm.runInContext(leer(ruta), app, { filename: ruta });
}
const enApp = async (codigo) => JSON.parse(await vm.runInContext('(async () => JSON.stringify(await (async () => {' + codigo + '})()))()', app));
const vida = (semilla, dias) => enApp(`await empezar(); vivir(${semilla}, ${dias}); await almacen.terminar(); return armarCambios(todasLasClaves());`);

/* --- Pruebas --- */
let bien = 0, mal = 0;
async function prueba(nombre, funcion) {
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
const globo = (id, mas) => ({ id, nombre: id, color: '#FF4D4D', peso: 3, material: 'caucho', periodicidad_n: 1, periodicidad_x: 7, padre_id: null, compensacion: 50, nota_proposito: '', estado: 'activo', creado_dia: '2026-03-01', soltado_dia: null, base: {}, ...mas });
const accion = (id, globoId, mas) => ({ id, globo_id: globoId, titulo: id, nota: '', estado: 'pendiente', creada_en: '2026-03-01T15:00:00Z', ...mas });
const TABLAS = (await db.query(`select tablename from pg_tables where schemaname = 'public' order by 1`)).rows.map((f) => f.tablename);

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
  const limpio = async () => JSON.parse(JSON.stringify(await bajar(YO)), (k, v) => (['actualizado_en', 'creado_en'].includes(k) ? undefined : v));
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
await prueba('reemplazar todo retira lo anterior con todo lo suyo', async () => {
  const dia = '2026-03-01', version = { globo_id: 'g1', desde: dia, peso: 1, material: 'caucho', periodicidad_n: 1, periodicidad_x: 7, compensacion: 50, estado: 'activo', gracia_desde: dia, en_escena: true, participa: true };
  await subir(YO, { ...vacio(), globos: [globo('g1')], versiones: [version], acciones: [accion('a1', 'g1')], motivos: [{ globo_id: 'g1', iniciado_dia: dia, motivo: 'olvido' }], bitacora: [{ globo_id: 'g1', dia, altura: 0 }] }, true);
  await subir(YO, { ...vacio(), globos: [globo('g2')] }, true);
  const t = await bajar(YO);
  igual([t.globos.map((g) => g.id), t.versiones, t.acciones, t.motivos, t.bitacora], [['g2'], [], [], [], []]);
});
await prueba('no más de dos niveles, sin importar el orden ni los borrados', async () => {
  await falla(subir(YO, { ...vacio(), globos: [globo('c', { padre_id: 'b' }), globo('b', { padre_id: 'a' }), globo('a')] }, true), /tercer nivel/);
  await subir(YO, { ...vacio(), globos: [globo('c', { padre_id: 'b' }), globo('b')] }, true);
  await falla(subir(YO, { ...vacio(), globos: [globo('a'), globo('b', { padre_id: 'a' })] }), /tercer nivel/);
  await subir(YO, { ...vacio(), globos: [globo('a'), globo('b', { padre_id: 'a' })] }, true);     // c ya no está
  await falla(subir(YO, { ...vacio(), globos: [globo('z', { padre_id: 'no-existe' })] }), /foreign key/);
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

console.log(mal ? `\n${mal} MAL, ${bien} bien` : `\nTODO BIEN: ${bien} pruebas`);
process.exit(mal ? 1 : 0);
