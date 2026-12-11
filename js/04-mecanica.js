/* GLOBOS — js/04-mecanica.js   (el orden de carga está en index.html)
   El corazón: altura, subida, rescate, agregación, ánimo. */
'use strict';

/* ---------------------------------------------------------------------------
   5. MECÁNICA
   El corazón de la app. Resumen:
     - Cada día que un globo no cumple su ritmo, SUBE:  h ← h + λ·(1 − h)
     - Solo BAJA con un rescate, que cuesta días distintos con acción.
     - Un globo con hijos toma su altura de ellos (función CES).
   Cada globo guarda una "foto" de cómo amaneció hoy (alturaAmanecer y
   rescateAmanecer). El estado de hoy se calcula siempre desde esa foto más
   las tareas completadas hoy. Así, cinco tareas el mismo día avanzan un solo
   día, y desmarcar una tarea deshace su efecto limpiamente.
   Cada globo anota además cómo terminó cada día (globo.diario): de ahí sale
   la pantalla de rachas.
   --------------------------------------------------------------------------- */
let simulando = false;   // mientras se reconstruye la bitácora: no se toca el historial real
function buscarGlobo(id) { return estado.globos.find((g) => g.id === id) || null; }
function hijosActivos(globo) { return estado.globos.filter((g) => g.padreId === globo.id && g.estadoGlobo === 'activo'); }
function esPadre(globo) { return hijosActivos(globo).length > 0; }
function accionesDe(globo) { return estado.acciones.filter((a) => a.globoId === globo.id); }
function tieneTareasPropias(globo) { return estado.acciones.some((a) => a.globoId === globo.id); }
function diaDeAccion(accion) { return accion.completadaEn ? fechaISO(new Date(accion.completadaEn)) : null; }
function rescateActivo(globo) { return !!(globo.rescate && !globo.rescate.terminadoEn); }

// ¿Está en la escena? Activo, y si tiene padre, el padre también.
function estaEnEscena(globo) {
  if (globo.estadoGlobo !== 'activo') return false;
  if (!globo.padreId) return true;
  const padre = buscarGlobo(globo.padreId);
  return !!padre && padre.estadoGlobo === 'activo';
}

// ¿Tiene altura propia que sube y baja? Los globos sin hijos, siempre.
// Un padre, solo si además tiene tareas propias (entra a la cuenta como un hijo más).
function participa(globo) { return estaEnEscena(globo) && (!esPadre(globo) || tieneTareasPropias(globo)); }

function lambdaDe(globo) { return globo.material === 'vidrio' ? parametros().lambdaVidrio : parametros().lambdaCaucho; }
function dmaxDe(globo) { return globo.material === 'vidrio' ? parametros().dmaxVidrio : parametros().dmaxCaucho; }
function diasParaRescatar(globo, altura) { return 1 + Math.round(altura * (dmaxDe(globo) - 1)); }

// Cuenta las acciones completadas entre dos días, ambos incluidos.
function contarAcciones(globo, desdeDia, hastaDia) {
  const d1 = numeroDeDia(desdeDia), d2 = numeroDeDia(hastaDia);
  let cuenta = 0;
  for (const a of estado.acciones) {
    if (a.globoId !== globo.id || a.estado !== 'completada' || !a.completadaEn) continue;
    const d = numeroDeDia(diaDeAccion(a));
    if (d >= d1 && d <= d2) cuenta++;
  }
  return cuenta;
}

// Al amanecer de "dia": ¿se cumplió el ritmo en los X días anteriores? (ventana deslizante)
function cumpliaAlAmanecer(globo, dia) {
  return contarAcciones(globo, sumarDias(dia, -globo.periodicidadX), sumarDias(dia, -1)) >= globo.periodicidadN;
}
// Período de gracia: un globo no sube durante sus primeros X días.
function enGracia(globo, dia) { return diasEntre(globo.graciaDesde || globo.creadoEn, dia) <= globo.periodicidadX; }

// Guarda (o actualiza) un rescate en el historial.
function registrarRescate(globo, rescate, fecha, terminado) {
  if (simulando) return;
  const registro = {
    id: globo.id + '|' + rescate.iniciadoEn, globoId: globo.id, fecha: fecha, iniciadoEn: rescate.iniciadoEn,
    alturaInicial: rescate.alturaInicial, diasRequeridos: rescate.diasRequeridos,
    motivo: rescate.motivo || null, terminado: terminado,
  };
  const i = estado.rescates.findIndex((r) => r.id === registro.id);
  if (i >= 0 && JSON.stringify(estado.rescates[i]) === JSON.stringify(registro)) return;
  if (i >= 0) estado.rescates[i] = registro; else estado.rescates.push(registro);
  almacen.guardarRescate(registro);
}

// AMANECER: lo que pasa al empezar un día nuevo. Se ejecuta una sola vez por día.
function amanecer(globo, dia) {
  // 1. Un rescate que terminó ayer ya quedó en el historial: se cierra.
  if (globo.rescate && globo.rescate.terminadoEn) globo.rescate = null;

  // 2. Los días de rescate viejos salen de la ventana. Lo ya bajado NO se pierde.
  if (globo.rescate) {
    const limite = numeroDeDia(dia) - Math.max(globo.periodicidadX, 7);
    globo.rescate.diasCumplidos = globo.rescate.diasCumplidos.filter((d) => numeroDeDia(d) >= limite);
    if (globo.rescate.diasCumplidos.length === 0) {
      registrarRescate(globo, globo.rescate, dia, false);   // quedó a medias; el globo se queda donde está
      globo.rescate = null;
    }
  }

  // 3. La subida: h ← h + λ·(1 − h). Nunca llega a 1.
  if (participa(globo) && !enGracia(globo, dia) && !cumpliaAlAmanecer(globo, dia)) {
    globo.altura = globo.altura + lambdaDe(globo) * (1 - globo.altura);
  }

  // 4. La foto del amanecer.
  globo.alturaAmanecer = globo.altura;
  globo.rescateAmanecer = copiar(globo.rescate);
  globo.ultimoRecalculo = dia;
}

// EL DÍA: parte de la foto del amanecer y aplica las tareas completadas ese día.
// Se puede llamar las veces que sea: siempre da lo mismo.
function aplicarDia(globo, dia) {
  let altura = globo.alturaAmanecer;
  let rescate = copiar(globo.rescateAmanecer);
  const anterior = globo.rescate;

  if (participa(globo) && altura > 0 && contarAcciones(globo, dia, dia) > 0) {
    if (!rescate) {
      // Sale la paloma. El costo se fija aquí y no se recalcula.
      rescate = { diasRequeridos: diasParaRescatar(globo, altura), alturaInicial: altura, diasCumplidos: [], iniciadoEn: dia, motivo: null, terminadoEn: null };
    }
    if (!rescate.diasCumplidos.includes(dia)) {
      rescate.diasCumplidos.push(dia);                              // un día distinto, por muchas tareas que haya
      altura = altura - rescate.alturaInicial / rescate.diasRequeridos;
      if (rescate.diasCumplidos.length >= rescate.diasRequeridos || altura < 0.0005) {
        altura = 0;                                                 // último día: vuelve a la mano
        rescate.terminadoEn = dia;
      }
    }
  }
  // El motivo ya respondido se conserva si es el mismo rescate.
  if (rescate && anterior && anterior.iniciadoEn === rescate.iniciadoEn && anterior.motivo) rescate.motivo = anterior.motivo;

  globo.altura = Math.max(0, altura);
  globo.rescate = rescate;
  anotarDia(globo, dia);
  if (simulando) return;

  // Historial: se anota el rescate terminado hoy, y se borra si se deshizo.
  const idVigente = rescate && rescate.terminadoEn === dia ? globo.id + '|' + rescate.iniciadoEn : null;
  for (const r of estado.rescates.filter((x) => x.globoId === globo.id && x.terminado && x.fecha === dia && x.id !== idVigente)) {
    estado.rescates = estado.rescates.filter((x) => x.id !== r.id);
    almacen.eliminarRescate(r.id);
  }
  if (idVigente) registrarRescate(globo, rescate, dia, true);
}

// RECÁLCULO: pone al día todos los globos. Es idempotente: si pasaron diez
// días se aplican los diez, una vez cada uno; abrir dos veces no sube nada.
function recalcularTodo() {
  const diaHoy = hoy();
  for (const globo of estado.globos) {
    if (!estaEnEscena(globo)) continue;        // los soltados quedan congelados

    // Si empieza a tener altura propia (p. ej. se quedó sin hijos), arranca con gracia.
    const ahoraParticipa = participa(globo);
    if (ahoraParticipa && !globo.participaba) { globo.graciaDesde = diaHoy; globo.alturaAmanecer = globo.altura; }
    globo.participaba = ahoraParticipa;

    let dia = globo.ultimoRecalculo;
    while (numeroDeDia(dia) < numeroDeDia(diaHoy)) {
      aplicarDia(globo, dia);                  // cierra el día que terminó
      dia = sumarDias(dia, 1);
      amanecer(globo, dia);                    // y amanece el siguiente
    }
    if (dia === diaHoy) aplicarDia(globo, diaHoy);
    almacen.guardarGlobo(globo);
  }
}

/* --- Agregación: la altura de un globo con hijos (función CES) --- */
function componentesDe(padre) {
  const lista = hijosActivos(padre).map((hijo) => ({ globo: hijo, peso: hijo.peso, altura: hijo.altura, esPropio: false }));
  if (tieneTareasPropias(padre)) lista.push({ globo: padre, peso: padre.peso, altura: padre.altura, esPropio: true });
  return lista;
}
function agregarCES(componentes, compensacion) {
  const p = parametros();
  const rho = p.rhoMin + (p.rhoMax - p.rhoMin) * (compensacion / 100);
  const pesoTotal = componentes.reduce((suma, c) => suma + c.peso, 0);
  if (pesoTotal <= 0) return 0;
  let salud;
  if (Math.abs(rho) < 0.05) {
    // Cerca de cero la fórmula no se puede evaluar: se usa su límite, la media geométrica.
    salud = 1;
    for (const c of componentes) {
      const s = 1 - c.altura;
      if (s <= 0) { salud = 0; break; }
      salud *= Math.pow(s, c.peso / pesoTotal);
    }
  } else {
    let suma = 0, hayCero = false;
    for (const c of componentes) {
      const s = 1 - c.altura;
      if (s <= 0) { if (rho < 0) { hayCero = true; break; } continue; }   // caso aparte: no dividir por cero
      suma += (c.peso / pesoTotal) * Math.pow(s, rho);
    }
    salud = hayCero ? 0 : Math.pow(suma, 1 / rho);
  }
  if (!isFinite(salud)) salud = 0;
  return limitar(1 - salud, 0, 1);
}
// La altura que se ve: propia si no tiene hijos, agregada si los tiene.
function alturaDe(globo) {
  if (esPadre(globo)) return agregarCES(componentesDe(globo), globo.compensacion);
  return globo.altura;
}
// Cuánto está arrastrando cada hijo al padre: lo que bajaría el padre si ese hijo estuviera en la mano.
function arrastres(padre) {
  const componentes = componentesDe(padre);
  const total = agregarCES(componentes, padre.compensacion);
  return componentes.map((c, i) => {
    const sinEl = componentes.map((x, j) => (j === i ? Object.assign({}, x, { altura: 0 }) : x));
    return Object.assign({}, c, { arrastre: Math.max(0, total - agregarCES(sinEl, padre.compensacion)) });
  });
}
/* --- Bitácora: cómo terminó cada día ---
   globo.diario = { 'AAAA-MM-DD': altura }. Se escribe en aplicarDia, así que el
   día de hoy se va corrigiendo y los días cerrados quedan fijos. Un día sin
   anotación es un día en que el globo no estaba en el cielo (no existía o
   estaba soltado). Solo anotan los globos con altura propia. */
function anotarDia(globo, dia) {
  if (!participa(globo)) return;
  if (!globo.diario) globo.diario = {};
  globo.diario[dia] = Math.round(globo.altura * 1000) / 1000;
}
// La altura con que terminó un día (la de ahora, si es hoy). null si ese día no estaba.
// Un racimo la calcula con la de sus hijos ese mismo día.
function alturaDelDia(globo, dia) {
  if (!esPadre(globo)) {
    const h = globo.diario ? globo.diario[dia] : undefined;
    return h === undefined ? null : h;
  }
  const componentes = [];
  for (const hijo of hijosActivos(globo)) {
    const h = hijo.diario ? hijo.diario[dia] : undefined;
    if (h !== undefined) componentes.push({ peso: hijo.peso, altura: h });
  }
  if (tieneTareasPropias(globo) && globo.diario && globo.diario[dia] !== undefined) componentes.push({ peso: globo.peso, altura: globo.diario[dia] });
  return componentes.length ? agregarCES(componentes, globo.compensacion) : null;
}
// Los globos de antes de la bitácora: se repite la mecánica desde que se inflaron,
// con las tareas guardadas, sobre una copia. Lo de hoy en adelante lo anota recalcularTodo.
function reconstruirDiario(globo) {
  const sim = copiar(globo);
  Object.assign(sim, { altura: 0, alturaAmanecer: 0, rescate: null, rescateAmanecer: null, estadoGlobo: 'activo', graciaDesde: globo.creadoEn, diario: {} });
  const fin = numeroDeDia(globo.ultimoRecalculo);
  let dia = numeroDeDia(globo.creadoEn) < fin - 1500 ? diaDesdeNumero(fin - 1500) : globo.creadoEn;
  simulando = true;
  try {
    while (numeroDeDia(dia) < fin) {
      aplicarDia(sim, dia);
      dia = sumarDias(dia, 1);
      amanecer(sim, dia);
    }
  } finally { simulando = false; }
  globo.diario = Object.assign(sim.diario, globo.diario || {});
  // Un globo soltado ya no se recalcula: su último día se anota con la altura que quedó.
  if (globo.estadoGlobo !== 'activo' && globo.diario[globo.ultimoRecalculo] === undefined && participa(sim)) {
    globo.diario[globo.ultimoRecalculo] = Math.round(globo.altura * 1000) / 1000;
  }
}

function fraseCompensacion(valor) {
  if (valor <= 15) return 'Nada: si uno está muy descuidado, arrastra al padre casi por completo.';
  if (valor <= 40) return 'Poco: el más descuidado pesa mucho más que los demás.';
  if (valor <= 65) return 'A medias: los que van bien ayudan, pero no tapan al que va mal.';
  if (valor <= 90) return 'Bastante: los que van bien compensan buena parte del descuido de otro.';
  return 'Totalmente: es un promedio. Uno bien cuidado compensa por completo a otro.';
}

/* --- Ánimo del niño --- */
function saludDelConjunto() {
  const lista = estado.globos.filter((g) => g.estadoGlobo === 'activo' && !g.padreId);
  if (!lista.length) return 1;
  let suma = 0, pesos = 0;
  for (const g of lista) { suma += g.peso * (1 - alturaDe(g)); pesos += g.peso; }
  return suma / pesos;
}
function animoDelNino() {
  const s = saludDelConjunto();
  if (s >= 0.8) return 'contento';
  if (s >= 0.5) return 'neutro';
  if (s >= 0.2) return 'preocupado';
  return 'triste';
}

/* --- Operaciones sobre globos y tareas --- */
function normalizarGlobo(g) {
  const dia = hoy();
  const base = {
    nombre: 'Globo', color: PALETA_GLOBOS[0], peso: 3, material: 'caucho', periodicidadN: 1, periodicidadX: 7,
    padreId: null, compensacion: 50, notaProposito: '', altura: 0, ultimoRecalculo: dia, rescate: null,
    estadoGlobo: 'activo', creadoEn: dia, graciaDesde: g.creadoEn || dia, alturaAmanecer: g.altura || 0,
    rescateAmanecer: null, participaba: true, soltadoEn: null, diario: {},
  };
  for (const campo in base) if (g[campo] === undefined) g[campo] = base[campo];
  return g;
}
function crearGlobo(datos) {
  const globo = normalizarGlobo(Object.assign({ id: nuevoId('g') }, datos));
  globo.color = globo.color || PALETA_GLOBOS[estado.globos.length % PALETA_GLOBOS.length];
  estado.globos.push(globo);
  almacen.guardarGlobo(globo);
  recalcularTodo();
  return globo;
}
/* --- Tareas que se repiten ---
   accion.repite = { cada: 2, unidad: 'dia' | 'semana' | 'mes' } o null.
   Al completarla aparece sola la siguiente, con fecha contada desde el día en
   que se hizo (si se atrasa, no se acumulan). Hasta esa fecha espera aparte y
   no se puede marcar. Todas las de una misma tarea comparten "serie". */
function normalizarRepeticion(rep) {
  if (!rep || !UNIDADES_REPETICION[rep.unidad]) return null;
  const cada = Math.round(Number(rep.cada));
  return isFinite(cada) && cada >= 1 ? { cada: Math.min(cada, 365), unidad: rep.unidad } : null;
}
function textoRepeticion(rep) {
  if (!rep) return '';
  const nombres = UNIDADES_REPETICION[rep.unidad];
  return rep.cada === 1 ? 'Cada ' + nombres[0] : 'Cada ' + rep.cada + ' ' + nombres[1];
}
function sumarMeses(iso, n) {
  const p = iso.split('-').map(Number);
  const total = p[0] * 12 + (p[1] - 1) + n, anio = Math.floor(total / 12), mes = total % 12;
  const ultimoDia = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();   // 31 ENE + 1 mes = 28 FEB
  return anio + '-' + dosCifras(mes + 1) + '-' + dosCifras(Math.min(p[2], ultimoDia));
}
function siguienteFecha(dia, rep) {
  if (rep.unidad === 'mes') return sumarMeses(dia, rep.cada);
  return sumarDias(dia, rep.cada * (rep.unidad === 'semana' ? 7 : 1));
}
// ¿Está esperando su turno? (se repite y su fecha todavía no llega)
function enEspera(accion) {
  return accion.estado === 'pendiente' && !!accion.repite && !!accion.vence && numeroDeDia(accion.vence) > numeroDeDia(hoy());
}
// ¿Sigue viva la serie? (queda una pendiente)
function serieViva(accion) {
  return !!accion.serie && estado.acciones.some((a) => a.serie === accion.serie && a.estado === 'pendiente');
}

function crearAccion(globo, titulo, repite) {
  const accion = { id: nuevoId('a'), globoId: globo.id, titulo: titulo, nota: '', vence: null, estado: 'pendiente', completadaEn: null, creadaEn: ahora().toISOString(), repite: normalizarRepeticion(repite) };
  if (accion.repite) accion.serie = accion.id;
  estado.acciones.push(accion);
  almacen.guardarAccion(accion);
  recalcularTodo();
  return accion;
}
// Completar una tarea. Devuelve qué pasó, para que la escena lo muestre.
function completarAccion(accion) {
  const globo = buscarGlobo(accion.globoId);
  const antes = { altura: globo.altura, teniaRescate: !!globo.rescate };
  accion.estado = 'completada';
  accion.completadaEn = ahora().toISOString();   // la hora real en que se completó
  let siguiente = null;
  if (accion.repite && !accion.siguienteId) {
    siguiente = {
      id: nuevoId('a'), globoId: accion.globoId, titulo: accion.titulo, nota: accion.nota || '',
      vence: siguienteFecha(diaDeAccion(accion), accion.repite), estado: 'pendiente', completadaEn: null,
      creadaEn: ahora().toISOString(), repite: copiar(accion.repite), serie: accion.serie || accion.id,
    };
    estado.acciones.push(siguiente);
    almacen.guardarAccion(siguiente);
    accion.siguienteId = siguiente.id;
  }
  almacen.guardarAccion(accion);
  recalcularTodo();
  return {
    salioPaloma: !antes.teniaRescate && !!globo.rescate,
    avanzo: globo.altura < antes.altura - 1e-9,
    termino: antes.altura > 0 && !!(globo.rescate && globo.rescate.terminadoEn),
    vuelve: siguiente ? siguiente.vence : null,
  };
}
function descompletarAccion(accion) {
  accion.estado = 'pendiente';
  accion.completadaEn = null;
  // Si era de las que se repiten, la siguiente que había aparecido se va (si nadie la tocó).
  if (accion.siguienteId) {
    const siguiente = estado.acciones.find((a) => a.id === accion.siguienteId);
    if (siguiente && siguiente.estado === 'pendiente') {
      estado.acciones = estado.acciones.filter((a) => a !== siguiente);
      almacen.eliminarAccion(siguiente.id);
    }
    delete accion.siguienteId;
  }
  almacen.guardarAccion(accion);
  recalcularTodo();
}
function quitarAccion(accion) {
  estado.acciones = estado.acciones.filter((a) => a.id !== accion.id);
  almacen.eliminarAccion(accion.id);
  recalcularTodo();
}
function fijarMotivo(globoId, iniciadoEn, motivo) {
  const globo = buscarGlobo(globoId);
  if (globo && globo.rescate && globo.rescate.iniciadoEn === iniciadoEn) { globo.rescate.motivo = motivo; almacen.guardarGlobo(globo); }
  const registro = estado.rescates.find((r) => r.id === globoId + '|' + iniciadoEn);
  if (registro) { registro.motivo = motivo; almacen.guardarRescate(registro); }
}
// Soltar es una decisión, no un descuido: el globo se archiva con todo su historial.
function soltarGlobo(globo) {
  if (rescateActivo(globo)) registrarRescate(globo, globo.rescate, hoy(), false);
  globo.rescate = null;
  globo.estadoGlobo = 'soltado'; globo.soltadoEn = hoy();
  almacen.guardarGlobo(globo);
  recalcularTodo();
}
function recuperarGlobo(globo) {
  const dia = hoy();
  const padre = globo.padreId ? buscarGlobo(globo.padreId) : null;
  if (globo.padreId && (!padre || padre.estadoGlobo !== 'activo')) globo.padreId = null;
  globo.estadoGlobo = 'activo'; globo.soltadoEn = null;
  // El tiempo que pasó archivado no cuenta: él y sus hijos retoman desde hoy, con gracia.
  for (const g of [globo].concat(estado.globos.filter((h) => h.padreId === globo.id))) {
    // Si vuelve el mismo día en que se soltó, la foto de ese amanecer sigue valiendo
    // (así una tarea de hoy no cuenta dos veces). Si pasó tiempo, hoy es su nuevo punto de partida.
    if (g.ultimoRecalculo !== dia) { g.alturaAmanecer = g.altura; g.rescateAmanecer = copiar(g.rescate); }
    g.ultimoRecalculo = dia; g.graciaDesde = dia; g.participaba = true;
    almacen.guardarGlobo(g);
  }
  recalcularTodo();
}
