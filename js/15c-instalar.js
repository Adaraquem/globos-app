/* GLOBOS — js/15c-instalar.js   (el orden de carga está en index.html)
   La app instalada: abrir sin red, ponerse al día sola y el botón INSTALAR. */
'use strict';

/* ---------------------------------------------------------------------------
   9c. INSTALAR
   Solo en la dirección publicada (https). Con doble clic no se puede, y en localhost
   estorbaría: guardaría los archivos mientras los estás cambiando. Para probarlo en
   localhost hay que abrir la app con ?instalable al final.
   --------------------------------------------------------------------------- */
const SE_INSTALA = location.protocol === 'https:' || location.search === '?instalable';
const ES_IPHONE = 'standalone' in navigator && navigator.maxTouchPoints > 0;      // o iPad: no dejan instalar desde un botón
let invitacion = null;        // lo que dan Chrome y Edge para abrir su ventana de instalar
let versionNueva = false;     // sw.js ya guardó una versión más nueva que esta
let ultimaRevision = Date.now();

if (SE_INSTALA && 'serviceWorker' in navigator) {
  const revisar = () => { ultimaRevision = Date.now(); if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage('revisar'); };
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((error) => console.warn('No se pudo guardar la app para abrirla sin red:', error));
    revisar();
  });
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'version-nueva') versionNueva = true; });
  // Una app instalada puede pasar días sin cerrarse. Al volver a ella se cambia a la versión
  // nueva, si no hay nada abierto; si no hay ninguna, se pregunta (máximo una vez por hora).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (versionNueva && !vista && !motivoPendiente) almacen.terminar().then(() => location.reload());
    else if (Date.now() - ultimaRevision > 3600000) revisar();
  });
}

function instalada() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
function sePuedeInstalar() { return SE_INSTALA && !instalada() && (!!invitacion || ES_IPHONE); }
function pintarInstalar() {
  $('titulo-instalar').classList.toggle('oculto', !sePuedeInstalar());
  if (vista && vista.tipo === 'cuenta') pintarVentana();
}
window.addEventListener('beforeinstallprompt', (e) => {
  if (!SE_INSTALA) return;
  e.preventDefault();         // que no salga el aviso del navegador: para eso está el botón
  invitacion = e;
  pintarInstalar();
});
window.addEventListener('appinstalled', () => { invitacion = null; pintarInstalar(); });

acciones.instalar = () => {
  if (!invitacion) { abrirVentana({ tipo: 'instalar', volverA: vista }); return; }
  const esta = invitacion;
  invitacion = null;          // cada invitación sirve una sola vez
  pintarInstalar();
  esta.prompt();
};
PLANTILLAS.instalar = () => cabeza('INSTALAR') + '<div class="v-cuerpo"><div class="bloque">' +
  '<p class="dato">1. Abre esta página en Safari.</p>' +
  '<p class="dato">2. Toca Compartir: el cuadro con una flecha hacia arriba. Puede estar dentro del botón «…».</p>' +
  '<p class="dato">3. Elige «Agregar a Inicio» (o «Añadir a pantalla de inicio»).</p>' +
  '<p class="dato tenue">La app instalada empieza vacía: inicia sesión en ella y aparecen tus globos.</p></div></div>';

// El navegador no debe borrar lo guardado para hacer espacio: puede haber cambios sin subir.
if (instalada() && navigator.storage && navigator.storage.persist) navigator.storage.persist();
pintarInstalar();
