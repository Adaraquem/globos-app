/* GLOBOS — sw.js
   Guarda la app en el dispositivo para que abra sin red. Es un "service worker": corre
   aparte de la página, y el navegador le pasa cada archivo que la página pide.
   Lo enciende js/15c-instalar.js. Tiene que estar en esta carpeta, no en js/.

   - La app se abre SIEMPRE desde la copia guardada: rápido y sin depender de la red.
   - Cuando termina de abrir se baja todo otra vez. Si algo cambió, se guarda como
     copia nueva y se usa la próxima vez que se abra. No hay número de versión que subir a
     mano: el nombre de la copia sale del contenido de los archivos.
   - Tampoco hay lista de archivos: se guarda lo que nombran index.html y los estilos.
   - Tus globos NO pasan por aquí (están en localStorage), ni lo que va a la nube.

   Pruebas: node pruebas/instalable.mjs */
'use strict';

const RAIZ = new URL('./', self.location.href).href;      // la carpeta de la app; también es la dirección de index.html
const PREFIJO = 'globos-app-';                            // otras apps de la misma dirección también guardan copias

/* --- Bajar la app --- */
// Qué archivos nombra este archivo. Las direcciones completas (https:, data:) no cuentan.
function nombradosEn(direccion, contenido) {
  const buscar = (patron, desde) => Array.from(new TextDecoder().decode(contenido).matchAll(patron), (m) => new URL(m[1], desde).href);
  if (direccion === RAIZ) return buscar(/(?:src|href)="([^":#]+)"/g, RAIZ);
  if (direccion.endsWith('.css')) return buscar(/url\("?([^":#)]+)"?\)/g, direccion);
  if (direccion.endsWith('.js')) return buscar(/'(js\/vendor\/[^']+)'/g, RAIZ);      // la librería de la nube se carga desde el programa
  return [];
}
async function bajarTodo() {
  const bajados = new Map();
  const bajar = async (direccion) => {
    if (bajados.has(direccion)) return;
    bajados.set(direccion, null);
    const respuesta = await fetch(direccion, { cache: 'no-cache', signal: AbortSignal.timeout(60000) });
    if (!respuesta.ok) throw new Error('No se pudo bajar ' + direccion);
    const contenido = await respuesta.arrayBuffer();
    bajados.set(direccion, { contenido: contenido, tipo: respuesta.headers.get('Content-Type') || '' });
    await Promise.all(nombradosEn(direccion, contenido).map(bajar));
  };
  await bajar(RAIZ);
  return bajados;
}
async function nombreDe(bajados) {
  const partes = Array.from(bajados.keys()).sort().flatMap((direccion) => [direccion, bajados.get(direccion).contenido]);
  const huella = await crypto.subtle.digest('SHA-256', await new Blob(partes).arrayBuffer());
  return PREFIJO + Array.from(new Uint8Array(huella).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

/* --- La copia guardada --- */
let actual = null;            // { nombre, copia }
async function copiaActual() {
  if (actual) return actual;
  for (const nombre of await caches.keys()) {
    if (!nombre.startsWith(PREFIJO)) continue;
    const copia = await caches.open(nombre);
    if (await copia.match(RAIZ)) return (actual = { nombre: nombre, copia: copia });      // index.html se guarda de último: si está, está todo
  }
  return null;
}
// Baja la app y, si cambió, la guarda y les avisa a las ventanas abiertas.
async function actualizar() {
  const bajados = await bajarTodo(), nombre = await nombreDe(bajados), vieja = await copiaActual();
  if (vieja && vieja.nombre === nombre) return;
  await caches.delete(nombre);                            // por si quedó una a medias
  const copia = await caches.open(nombre);
  const guardar = (direccion) => copia.put(direccion, new Response(bajados.get(direccion).contenido, { headers: { 'Content-Type': bajados.get(direccion).tipo } }));
  await Promise.all(Array.from(bajados.keys()).filter((direccion) => direccion !== RAIZ).map(guardar));
  await guardar(RAIZ);
  actual = { nombre: nombre, copia: copia };
  for (const otra of await caches.keys()) if (otra.startsWith(PREFIJO) && otra !== nombre) await caches.delete(otra);
  if (vieja) for (const pagina of await self.clients.matchAll({ includeUncontrolled: true })) pagina.postMessage('version-nueva');
}
let trabajo = null, ultimaRevision = 0;
function revisar() {
  ultimaRevision = Date.now();
  if (!trabajo) trabajo = actualizar().catch(() => {}).finally(() => { trabajo = null; });      // sin red: será la próxima
  return trabajo;
}

/* --- Lo que pide el navegador --- */
self.addEventListener('install', (e) => { e.waitUntil(actualizar().then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('message', (e) => { if (e.data === 'revisar') e.waitUntil(revisar()); });
self.addEventListener('fetch', (e) => {
  const pedido = e.request, direccion = pedido.url.split(/[?#]/)[0];
  if (pedido.method !== 'GET' || !direccion.startsWith(RAIZ)) return;      // la nube y lo ajeno siguen su camino
  const abre = pedido.mode === 'navigate' && (direccion === RAIZ || direccion === RAIZ + 'index.html');
  e.respondWith(copiaActual().then(async (a) => (a && await a.copia.match(abre ? RAIZ : direccion)) || fetch(pedido)));
  // La página pide revisar cuando termina de cargar, para no mezclarle archivos de dos versiones.
  // Si en 20 segundos no lo pidió, es que está dañada: se revisa igual, para que se pueda arreglar.
  if (abre) e.waitUntil(new Promise((seguir) => setTimeout(seguir, 20000)).then(() => (Date.now() - ultimaRevision > 25000 ? revisar() : null)));
});
