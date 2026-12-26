/* GLOBOS — pruebas/00-antes.js   (se carga ANTES que la app)
   Un localStorage de mentira y un reloj que se mueve a mano, para que las
   pruebas no toquen tus datos y den siempre lo mismo. */
'use strict';

const discoDePruebas = new Map();
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (clave) => (discoDePruebas.has(clave) ? discoDePruebas.get(clave) : null),
    setItem: (clave, valor) => { discoDePruebas.set(clave, String(valor)); },
    removeItem: (clave) => { discoDePruebas.delete(clave); },
  },
});

let relojDePruebas = 0;
Date.now = () => relojDePruebas;
