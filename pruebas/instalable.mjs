/* GLOBOS — pruebas/instalable.mjs
   Pruebas de sw.js, el que guarda la app para abrirla sin red. Necesitan Node y nada más:
     node pruebas/instalable.mjs
   sw.js corre aquí con una red y un almacén de mentira. La red lee los archivos de esta
   carpeta, así que también avisa si la app usa un archivo que no quedaría guardado. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const CARPETA = path.resolve(import.meta.dirname, '..');
const RAIZ = 'https://alguien.github.io/globos-app/';

// Un navegador de mentira con sw.js adentro
function navegador() {
  const n = { conRed: true, cambiados: {}, avisos: [], pedidos: [], copias: new Map(), oyentes: {} };
  const abrirCopia = (nombre) => {
    if (!n.copias.has(nombre)) n.copias.set(nombre, new Map());
    const copia = n.copias.get(nombre);
    return { match: async (d) => copia.get(d)?.clone(), put: async (d, r) => { copia.set(d, r); } };
  };
  const mundo = {
    URL, Blob, Response, TextDecoder, AbortSignal, Uint8Array, Map, console,
    crypto: globalThis.crypto,
    setTimeout: (f) => setTimeout(f, 0),                 // sin esperar de verdad
    fetch: async (pedido) => {
      const direccion = typeof pedido === 'string' ? pedido : pedido.url;
      n.pedidos.push(direccion);
      if (!n.conRed) throw new TypeError('sin red');
      const nombre = decodeURIComponent(direccion.slice(RAIZ.length)) || 'index.html';
      if (nombre in n.cambiados) return n.cambiados[nombre] === null ? new Response('', { status: 404 }) : new Response(n.cambiados[nombre]);
      const archivo = path.join(CARPETA, nombre);
      return fs.existsSync(archivo) ? new Response(fs.readFileSync(archivo)) : new Response('', { status: 404 });
    },
    caches: { open: async (nombre) => abrirCopia(nombre), keys: async () => [...n.copias.keys()], delete: async (nombre) => n.copias.delete(nombre) },
  };
  mundo.self = {
    location: new URL('sw.js', RAIZ),
    addEventListener: (cual, f) => { n.oyentes[cual] = f; },
    skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => [{ postMessage: (m) => n.avisos.push(m) }] },
  };
  n.encender = () => vm.runInNewContext(fs.readFileSync(path.join(CARPETA, 'sw.js'), 'utf8'), { ...mundo });
  // Lanza un evento y espera a que termine todo lo que dejó andando
  n.evento = async (cual, datos) => {
    const espera = [];
    let respuesta;
    n.oyentes[cual](Object.assign({ waitUntil: (p) => espera.push(p), respondWith: (p) => { respuesta = p; } }, datos));
    const salida = await respuesta;
    await Promise.all(espera);
    return salida;
  };
  n.instalar = () => n.evento('install');
  n.pedir = (direccion, modo) => n.evento('fetch', { request: { url: new URL(direccion, RAIZ).href, method: 'GET', mode: modo || 'no-cors' } });
  n.abrir = (direccion) => n.pedir(direccion || './', 'navigate');
  n.guardados = () => [...n.copias].filter(([nombre]) => nombre.startsWith('globos-app-'));
  n.encender();
  return n;
}
const enDisco = (nombre) => fs.readFileSync(path.join(CARPETA, nombre), 'utf8');

const pruebas = {
  async 'guarda todo lo que la app usa'() {
    const n = navegador();
    await n.instalar();
    const [[, copia]] = n.guardados(), listar = (carpeta, final) => fs.readdirSync(path.join(CARPETA, carpeta)).filter((f) => f.endsWith(final)).map((f) => carpeta + '/' + f);
    const hacenFalta = ['', 'manifest.webmanifest', ...listar('js', '.js'), ...listar('js/vendor', '.js'), ...listar('css', '.css'), ...listar('fuentes', '.woff2')];
    for (const f of hacenFalta) assert.ok(copia.has(RAIZ + f), 'no quedó guardado: ' + (f || 'index.html'));
  },
  async 'sin red abre igual, también al volver de Google'() {
    const n = navegador();
    await n.instalar();
    n.conRed = false;
    for (const d of ['./', 'index.html', './?code=abc']) assert.equal(await (await n.abrir(d)).text(), enDisco('index.html'), d);
    assert.equal(await (await n.pedir('js/04-mecanica.js')).text(), enDisco('js/04-mecanica.js'));
  },
  async 'no se mete con la nube ni con otras páginas'() {
    const n = navegador();
    await n.instalar();
    assert.equal(await n.pedir('https://x.supabase.co/rest/v1/rpc/sincronizar'), undefined);
    assert.equal(await n.pedir('https://alguien.github.io/otra-app/js/01-configuracion.js'), undefined);
    assert.equal(await (await n.abrir('pruebas.html')).text(), enDisco('pruebas.html'));
  },
  async 'si nada cambió, no avisa ni guarda otra vez'() {
    const n = navegador();
    await n.instalar();
    const antes = n.guardados()[0];
    await n.abrir();
    assert.deepEqual(n.guardados().map(([nombre]) => nombre), [antes[0]]);
    assert.equal(n.guardados()[0][1], antes[1]);
    assert.deepEqual(n.avisos, []);
  },
  async 'una versión nueva se guarda completa, avisa y se usa la próxima vez'() {
    const n = navegador();
    await n.instalar();
    n.cambiados['js/05-sonido.js'] = '/* nuevo */';
    assert.equal(await (await n.abrir()).text(), enDisco('index.html'));
    assert.deepEqual(n.avisos, ['version-nueva']);
    assert.equal(n.guardados().length, 1, 'la vieja se borra');
    n.conRed = false;
    assert.equal(await (await n.pedir('js/05-sonido.js')).text(), '/* nuevo */');
  },
  async 'si la página ya pidió revisar, no se baja todo dos veces'() {
    const n = navegador();
    await n.instalar();
    await n.evento('message', { data: 'revisar' });
    const antes = n.pedidos.length;
    await n.abrir();
    assert.equal(n.pedidos.length, antes);
  },
  async 'una bajada a medias no daña la que hay'() {
    const n = navegador();
    await n.instalar();
    n.cambiados['js/05-sonido.js'] = '/* nuevo */';
    n.cambiados['js/17-arranque.js'] = null;               // 404
    await n.abrir();
    assert.deepEqual(n.avisos, []);
    n.conRed = false;
    assert.equal(await (await n.pedir('js/05-sonido.js')).text(), enDisco('js/05-sonido.js'));
  },
  async 'si se cerró mientras guardaba, no toma esa copia por buena'() {
    const n = navegador();
    await n.instalar();
    const [nombre, copia] = n.guardados()[0];
    copia.delete(RAIZ);                                    // index.html se guarda de último
    copia.delete(RAIZ + 'js/04-mecanica.js');
    n.encender();
    await n.instalar();
    assert.ok(n.copias.get(nombre).has(RAIZ + 'js/04-mecanica.js'));
  },
  async 'sin red no se puede instalar a medias'() {
    const n = navegador();
    n.conRed = false;
    await assert.rejects(n.instalar());
    assert.deepEqual(n.guardados(), []);
  },
  async 'no borra las copias de otras apps de la misma dirección'() {
    const n = navegador();
    n.copias.set('otra-app-1', new Map());
    await n.instalar();
    n.cambiados['js/05-sonido.js'] = '/* nuevo */';
    await n.abrir();
    assert.ok(n.copias.has('otra-app-1'));
  },
};

let mal = 0;
for (const nombre in pruebas) {
  try { await pruebas[nombre](); console.log('BIEN  ' + nombre); }
  catch (error) { mal++; console.log('MAL   ' + nombre + '\n      ' + (error.stack || error)); }
}
console.log(mal ? '\n' + mal + ' MAL' : '\nTODO BIEN: ' + Object.keys(pruebas).length + ' pruebas');
process.exitCode = mal ? 1 : 0;
