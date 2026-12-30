/* GLOBOS — pruebas/01-arnes.js
   Lo mínimo para escribir pruebas sin instalar nada, y ayudas para "vivir" días. */
'use strict';

const listaDePruebas = [];
function grupo(titulo) { listaDePruebas.push({ titulo: titulo }); }
function prueba(nombre, funcion) { listaDePruebas.push({ nombre: nombre, funcion: funcion }); }

function igual(real, esperado, que) {
  const a = JSON.stringify(real), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((que ? que + ': ' : '') + 'esperaba ' + b + ' y salió ' + a);
}
function cerca(real, esperado, que) {
  if (!(Math.abs(real - esperado) < 1e-9)) throw new Error((que ? que + ': ' : '') + 'esperaba ' + esperado + ' y salió ' + real);
}

// Si un archivo ni siquiera carga, sus pruebas no existirían y todo parecería bien.
const erroresDeCarga = [];
window.addEventListener('error', (e) => { erroresDeCarga.push(e.message + ' (' + e.filename + ':' + e.lineno + ')'); });

async function correrPruebas() {
  const salida = document.getElementById('resultados');
  let bien = 0, mal = 0;
  const linea = (etiqueta, clase, texto) => {
    const el = document.createElement(etiqueta);
    el.className = clase; el.textContent = texto;
    salida.appendChild(el);
  };
  for (const e of erroresDeCarga) { mal++; linea('div', 'mal', 'MAL   No cargó: ' + e); }
  for (const p of listaDePruebas) {
    if (p.titulo) { linea('h2', '', p.titulo); continue; }
    try {
      await empezar();
      await p.funcion();
      bien++; linea('div', 'bien', 'BIEN  ' + p.nombre);
    } catch (error) {
      mal++; linea('div', 'mal', 'MAL   ' + p.nombre + '\n      ' + (error.stack || error));
    }
  }
  const resumen = document.getElementById('resumen');
  resumen.className = mal ? 'mal' : 'bien';
  resumen.textContent = mal ? mal + ' MAL, ' + bien + ' bien' : 'TODO BIEN: ' + bien + ' pruebas';
}

/* --- Ayudas --- */
const ESTADO_INICIAL = copiar(estado);
// Cada prueba empieza vacía, el 1 de marzo de 2026 a las 10 a. m. de Bogotá.
async function empezar() {
  relojDePruebas = Date.UTC(2026, 2, 1, 15, 0, 0);
  await almacen.borrarTodo();
  Object.assign(estado, copiar(ESTADO_INICIAL));
}
function pasarDias(n) { relojDePruebas += n * 86400000; recalcularTodo(); }
function atender(globo, titulo) { const a = crearAccion(globo, titulo || 'Tarea'); return { accion: a, resultado: completarAccion(a) }; }
// Un globo que ya va por cierta altura
function globoEnAltura(altura, datos) {
  const g = crearGlobo(Object.assign({ nombre: 'Globo' }, datos));
  g.altura = altura; g.alturaAmanecer = altura;
  if (g.base) g.base.altura = altura;
  return g;
}

/* --- Una vida al azar, pero siempre la misma para cada semilla ---
   Usa las mismas funciones que los botones. No toca a los hijos de un padre
   soltado (están congelados con él). "extras" son operaciones de más: van aparte
   para que las vidas grabadas en 02-referencia.js sigan siendo las mismas. */
function vivir(semilla, dias, alCerrarElDia, extras) {
  let s = semilla;
  const azar = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const uno = (lista) => lista[Math.floor(azar() * lista.length)];
  const minuto = () => { relojDePruebas += 60000; };
  const enCielo = () => estado.globos.filter(estaEnEscena);
  const ajenos = (g) => estado.globos.filter((p) => p !== g && p.estadoGlobo === 'activo' && !p.padreId);
  const config = () => ({ peso: 1 + Math.floor(azar() * 5), material: azar() < 0.4 ? 'vidrio' : 'caucho', periodicidadN: 1 + Math.floor(azar() * 3), periodicidadX: 1 + Math.floor(azar() * 8) });
  const repeticiones = [null, null, null, { cada: 1, unidad: 'dia' }, { cada: 1, unidad: 'semana' }, { cada: 1, unidad: 'mes' }];

  const ops = {
    crear() {
      if (estado.globos.length >= 9) return;
      const padre = azar() < 0.4 ? uno(ajenos(null).concat([null])) : null;
      crearGlobo(Object.assign({ nombre: 'G' + estado.globos.length, padreId: padre ? padre.id : null }, config()));
    },
    tarea() { const g = uno(enCielo()); if (g && (!esPadre(g) || azar() < 0.2)) crearAccion(g, 'T', uno(repeticiones)); },
    completar() {
      const a = uno(estado.acciones.filter((x) => x.estado === 'pendiente' && !enEspera(x) && estaEnEscena(buscarGlobo(x.globoId))));
      if (!a) return;
      const r = completarAccion(a), g = buscarGlobo(a.globoId);
      if (r.salioPaloma && azar() < 0.6) fijarMotivo(g.id, g.rescate.iniciadoEn, uno(Object.keys(MOTIVOS)));
    },
    desmarcar() {
      const a = uno(estado.acciones.filter((x) => x.estado === 'completada' && diaDeAccion(x) === hoy() && estaEnEscena(buscarGlobo(x.globoId))));
      if (a) descompletarAccion(a);
    },
    quitar() { const a = uno(estado.acciones.filter((x) => x.estado === 'pendiente' && estaEnEscena(buscarGlobo(x.globoId)))); if (a) quitarAccion(a); },
    editar() {
      const g = uno(enCielo());
      if (!g) return;
      const datos = config();
      if (azar() < 0.4 && !estado.globos.some((x) => x.padreId === g.id)) { const p = uno(ajenos(g).concat([null])); datos.padreId = p ? p.id : null; }
      editarGlobo(g, datos);
    },
    soltar() { const g = uno(enCielo()); if (g) soltarGlobo(g); },
    recuperar() { const g = uno(estado.globos.filter((x) => x.estadoGlobo === 'soltado')); if (g) recuperarGlobo(g); },
    eliminar() { const g = uno(estado.globos); if (g) eliminarGlobo(g); },
    borrarHecha() { const a = uno(estado.acciones.filter((x) => x.estado === 'completada')); if (a) quitarAccion(a); },
    parametros() { cambiarParametros({ lambdaCaucho: 0.1 + Math.floor(azar() * 4) / 10, dmaxCaucho: 2 + Math.floor(azar() * 6) }); },
  };
  const bolsa = ['crear', 'tarea', 'tarea', 'tarea', 'completar', 'completar', 'completar', 'completar', 'completar', 'completar', 'desmarcar', 'quitar', 'editar', 'soltar', 'recuperar', 'recuperar'].concat(extras || []);
  ops.crear(); ops.crear();
  for (let d = 0; d < dias; d++) {
    const cuantas = Math.floor(azar() * 5);
    for (let i = 0; i < cuantas; i++) { minuto(); ops[uno(bolsa)](); }
    if (azar() < 0.03) ops.parametros();
    if (alCerrarElDia) alCerrarElDia(d);
    relojDePruebas = Math.floor(relojDePruebas / 86400000) * 86400000 + 15 * 3600000;   // otra vez las 10 a. m.
    pasarDias(azar() < 0.12 ? 2 + Math.floor(azar() * 5) : 1);
  }
}
// Una foto corta de cómo están los globos
function foto() {
  return hoy() + ' ' + estado.globos.map((g) => g.altura.toFixed(6) + (g.rescate ? 'p' + g.rescate.diasCumplidos.length + '/' + g.rescate.diasRequeridos : '') + (g.estadoGlobo === 'soltado' ? 's' : '')).join(' ');
}
function fotoDeRescates() {
  return estado.rescates.map((r) => estado.globos.findIndex((g) => g.id === r.globoId) + ':' + r.iniciadoEn + '>' + r.fecha + (r.terminado ? '' : '!') + (r.motivo ? ' ' + r.motivo : '')).sort();
}
