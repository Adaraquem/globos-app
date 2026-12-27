/* GLOBOS — js/02b-nube.js   (el orden de carga está en index.html)
   La ÚNICA parte que habla con Supabase: la sesión y las dos funciones del servidor. */
'use strict';

/* ---------------------------------------------------------------------------
   2b. LA NUBE
   Aquí se pegan las direcciones del servidor (docs/guia-fase-2.md dice de dónde
   salen). Mientras estén vacías, o si la app se abre con doble clic, no hay nube:
   todo funciona solo en este navegador, como siempre.

   La clave que va aquí es la PÚBLICA (sb_publishable_…). Puede verse en el código:
   sin iniciar sesión no abre nada. La secreta (sb_secret_…) NUNCA va aquí.
   --------------------------------------------------------------------------- */
const NUBES = {
  desarrollo: { url: 'https://dzbqstymukmisgghplgm.supabase.co', clave: 'sb_publishable_VA1aUhL8tpTn3iwZYgMUIw_JyDgP-GP' },   // cuando la app se abre desde localhost
  produccion: { url: 'https://gnrztspbmohcxjwicsgr.supabase.co', clave: 'sb_publishable_SNRHNNVX8QkGFs2EWuYDsw_SYtmgYCs' },   // cuando se abre desde su dirección publicada
};
const LIBRERIA_NUBE = 'js/vendor/supabase-2.121.0.js';   // solo se carga si hay nube

// Para no esperar eternamente a una red que no contesta
function conLimite(promesa, ms) {
  return new Promise((resolver, rechazar) => {
    const reloj = setTimeout(() => rechazar(new Error('La nube no contestó a tiempo.')), ms);
    promesa.then(resolver, rechazar).finally(() => clearTimeout(reloj));
  });
}
function cargarGuion(direccion) {
  return new Promise((resolver, rechazar) => {
    const guion = document.createElement('script');
    guion.src = direccion;
    guion.onload = resolver;
    guion.onerror = () => rechazar(new Error('No se pudo cargar ' + direccion));
    document.head.appendChild(guion);
  });
}

const nube = {
  cliente: null,

  datos() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return null;
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    const cual = local ? NUBES.desarrollo : NUBES.produccion;
    return cual.url && cual.clave ? cual : null;
  },
  disponible() { return !!this.datos(); },
  sinRed() { return navigator.onLine === false; },      // modo avión. Que diga que hay red no garantiza que llegue.

  async conectar() {
    if (this.cliente || !this.disponible()) return;
    if (!window.supabase) await cargarGuion(LIBRERIA_NUBE);
    const { url, clave } = this.datos();
    this.cliente = window.supabase.createClient(url, clave, { auth: { flowType: 'pkce' } });
  },
  // Quién tiene la sesión abierta: { id, correo }, o null si nadie.
  async usuario() {
    await this.conectar();
    if (!this.cliente) return null;
    const { data, error } = await this.cliente.auth.getSession();
    if (error) throw error;
    return data.session ? { id: data.session.user.id, correo: data.session.user.email } : null;
  },
  // Se va a la página de Google y vuelve a esta misma dirección.
  async entrar() {
    await this.conectar();
    const { error } = await this.cliente.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
    });
    if (error) throw error;
  },
  async salir() {
    await this.conectar();
    const { error } = await this.cliente.auth.signOut({ scope: 'local' });   // solo en este dispositivo
    if (error) throw error;
  },

  async _llamar(funcion, valores, ms) {
    const { data, error, status } = await this.cliente.rpc(funcion, valores).abortSignal(AbortSignal.timeout(ms));
    if (!error) return data;
    const fallo = new Error(error.message);
    fallo.noPermitida = error.message === 'cuenta_no_permitida';
    // El servidor lo leyó y dijo que no: insistir con lo mismo no sirve. Sin red es otra cosa.
    fallo.rechazado = status >= 400 && status < 500 && ![401, 408, 429].includes(status);
    throw fallo;
  },
  bajar(ms) { return this._llamar('bajar_todo', {}, ms); },
  // Sube lo pendiente y devuelve lo que cambió en la nube desde "desde", con la hora del servidor.
  sincronizar(cambios, dispositivo, desde, reemplazar, ms) {
    return this._llamar('sincronizar', { p_cambios: cambios, p_dispositivo: dispositivo, p_desde: desde, p_reemplazar: reemplazar }, ms);
  },
};
