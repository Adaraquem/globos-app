/* GLOBOS — js/13-paneles.js   (el orden de carga está en index.html)
   El contenido de cada panel (se escribe como texto HTML). */
'use strict';

/* --- 6.2 El globo abierto. El orden importa: primero las tareas. --- */
function formNuevaTarea(g) {
  return '<form class="nueva-tarea" data-form="nueva-tarea" data-id="' + g.id + '">' +
    '<input type="text" name="titulo" placeholder="Nueva tarea…" maxlength="140" autocomplete="off" enterkeyhint="done" aria-label="Nueva tarea">' +
    '<button class="boton" aria-label="Añadir tarea">+</button>' + campoRepeticion(null) + '</form>';
}
// "Se repite": una lista corta y, si se elige "Otro…", cada cuántos días, semanas o meses.
function claveRepeticion(rep) {
  if (!rep) return '';
  const clave = rep.unidad + '-' + rep.cada;
  return OPCIONES_REPETICION.some((o) => o[0] === clave) ? clave : 'otro';
}
function campoRepeticion(rep) {
  const clave = claveRepeticion(rep), otro = clave === 'otro';
  return '<label class="repite"><span>Se repite</span><select name="repite" data-repite aria-label="Se repite">' +
    OPCIONES_REPETICION.map((o) => '<option value="' + o[0] + '"' + (o[0] === clave ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' +
    '<div class="repite-otro' + (otro ? '' : ' oculto') + '"><span>Cada</span>' +
    '<input type="number" name="cada" min="1" max="365" value="' + (otro ? rep.cada : 4) + '" aria-label="Cada cuánto">' +
    '<select name="unidad" aria-label="Unidad">' + Object.keys(UNIDADES_REPETICION).map((u) =>
      '<option value="' + u + '"' + (otro && rep.unidad === u ? ' selected' : '') + '>' + UNIDADES_REPETICION[u][1] + '</option>').join('') + '</select></div>';
}
function htmlRepite(a) {
  return a.repite ? '<span class="t-repite"><i class="icono-repite" aria-hidden="true"></i>' + textoRepeticion(a.repite) + '</span>' : '';
}
// El botón de la caneca, igual en las tareas y en el historial
function botonEliminar(a) {
  return '<button class="eliminar" data-accion="eliminar-tarea" data-id="' + a.id + '" title="Eliminar" aria-label="Eliminar: ' + escapar(a.titulo) + '">' +
    '<svg viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M4 0h2v1h3v1H1V1h3zM2 3h6v7H2zM3 4v5h1V4zM6 4v5h1V4z" fill-rule="evenodd"/></svg></button>';
}
function ordenDeTareas(a, b) {
  if (a.vence && b.vence && a.vence !== b.vence) return a.vence < b.vence ? -1 : 1;
  if (a.vence && !b.vence) return -1;
  if (!a.vence && b.vence) return 1;
  return (a.creadaEn || '') < (b.creadaEn || '') ? -1 : 1;
}
function htmlTarea(a, v) {
  if (v.tareaAbierta === a.id) {
    return '<form class="tarea-editor" data-form="tarea" data-id="' + a.id + '">' +
      '<input type="text" name="titulo" value="' + escapar(a.titulo) + '" maxlength="140" required aria-label="Título">' +
      '<textarea name="nota" rows="2" placeholder="Nota (opcional)" aria-label="Nota">' + escapar(a.nota || '') + '</textarea>' +
      '<label class="en-linea">PARA EL <input type="date" name="vence" value="' + (a.vence || '') + '"></label>' +
      campoRepeticion(a.repite) +
      '<div class="botones" style="margin-top:2px"><button class="boton principal">GUARDAR</button>' +
      '<button type="button" class="boton" data-accion="eliminar-tarea" data-id="' + a.id + '">ELIMINAR</button>' +
      '<button type="button" class="boton suave" data-accion="abrir-tarea" data-id="">CANCELAR</button></div></form>';
  }
  const titulo = '<div class="t-titulo" data-accion="abrir-tarea" data-id="' + a.id + '">' + escapar(a.titulo) + htmlRepite(a) +
    (a.nota ? '<span class="t-nota">' + escapar(a.nota) + '</span>' : '') + '</div>';
  if (enEspera(a)) {
    // Todavía no le toca: se ve, pero no se puede marcar.
    const cuando = diasEntre(hoy(), a.vence) === 1 ? 'MAÑANA' : fechaCorta(a.vence);
    return '<div class="tarea espera"><span class="casilla espera" aria-hidden="true"></span>' + titulo + '<span class="t-vence">' + cuando + '</span>' + botonEliminar(a) + '</div>';
  }
  const vence = a.vence ? '<span class="t-vence">' + (numeroDeDia(a.vence) < numeroDeDia(hoy()) ? 'ERA ' : '') + fechaCorta(a.vence) + '</span>' : '<span></span>';
  return '<div class="tarea"><button class="casilla" data-accion="marcar" data-id="' + a.id + '" aria-label="Completar: ' + escapar(a.titulo) + '"></button>' +
    titulo + vence + botonEliminar(a) + '</div>';
}
function bloqueTareas(g, v, titulo) {
  const dia = hoy();
  const pendientes = accionesDe(g).filter((a) => a.estado === 'pendiente').sort(ordenDeTareas);
  const paraHoy = pendientes.filter((a) => !enEspera(a)), luego = pendientes.filter(enEspera);
  const hechasHoy = accionesDe(g).filter((a) => a.estado === 'completada' && diaDeAccion(a) === dia);
  let html = '<div class="bloque"><h3>' + titulo + '</h3>';
  if (!paraHoy.length && !hechasHoy.length) html += '<p class="dato tenue">' + (luego.length ? 'Nada pendiente por hoy.' : 'Sin tareas pendientes. Escribe una abajo.') + '</p>';
  for (const a of paraHoy) html += htmlTarea(a, v);
  for (const a of hechasHoy) {
    html += '<div class="tarea hecha"><button class="casilla hecha" data-accion="desmarcar" data-id="' + a.id + '" aria-label="Desmarcar: ' + escapar(a.titulo) + '"></button>' +
      '<div class="t-titulo">' + escapar(a.titulo) + htmlRepite(a) + '</div><span class="t-vence">HOY</span>' + botonEliminar(a) + '</div>';
  }
  if (luego.length) {
    html += '<span class="rotulo-campo espera-rotulo">Vuelven pronto</span>';
    for (const a of luego) html += htmlTarea(a, v);
  }
  return html + formNuevaTarea(g) + '</div>';
}
function filasRacimo(g) {
  const total = alturaDe(g);
  return arrastres(g).map((c) => {
    const ancho = total > 0.001 ? Math.round(limitar(c.arrastre / total, 0, 1) * 100) : 0;
    const atributos = c.esPropio ? 'disabled' : 'data-accion="abrir-globo" data-id="' + c.globo.id + '"';
    return '<button class="fila-hijo" ' + atributos + '><i class="punto" style="background:' + c.globo.color + '"></i>' +
      '<span class="nombre">' + escapar(c.esPropio ? 'Tareas propias' : c.globo.nombre) + '</span>' +
      '<span class="dato">' + c.altura.toFixed(2) + '</span>' +
      '<span class="arrastre"><i style="width:' + ancho + '%"></i></span></button>';
  }).join('');
}
function bloqueRacimo(g, propias) {
  let html = '<div class="bloque"><h3>RACIMO: QUIÉN TIRA HACIA ARRIBA</h3><div id="vivo-hijos">' + filasRacimo(g) + '</div>' +
    '<p class="dato tenue">La barra rosa es cuánto arrastra cada uno al racimo.</p>';
  if (g.estadoGlobo === 'activo') {
    html += '<span class="rotulo-campo" style="margin-top:16px">¿Se compensan entre sí?</span>' +
      '<input type="range" min="0" max="100" step="1" value="' + g.compensacion + '" data-deslizador="compensacion" data-id="' + g.id + '" aria-label="¿Se compensan entre sí?">' +
      '<div class="extremos"><span>NADA</span><span>TOTALMENTE</span></div>' +
      '<p class="dato" id="vivo-frase">' + fraseCompensacion(g.compensacion) + '</p>';
    if (!propias) {
      html += '<details><summary>Añadir tareas propias</summary><p class="dato tenue">Opcional. Si este globo tiene tareas suyas, cuenta como un hijo más.</p>' + formNuevaTarea(g) + '</details>';
    }
  }
  return html + '</div>';
}
function bloqueEstado(g) {
  const h = alturaDe(g), padre = esPadre(g), dia = hoy();
  let html = '<div class="bloque"><h3>ESTADO</h3>' +
    '<div class="altura"><span class="dato grande" id="vivo-altura">' + h.toFixed(2) + '</span><span class="dato tenue" id="vivo-zona">' + zonaDeAltura(h) + '</span></div>' +
    '<div class="medidor" id="vivo-medidor" style="--c:' + g.color + '">' + htmlMedidor(h) + '</div>' +
    '<div class="extremos"><span>MANO</span><span>ESPACIO</span></div>';
  if (padre) html += '<p class="dato tenue">Su altura sale de sus globos hijos. Se baja atendiéndolos a ellos.</p>';
  if (!padre || tieneTareasPropias(g)) {
    const llevo = contarAcciones(g, sumarDias(dia, 1 - g.periodicidadX), dia);
    const alDia = llevo >= g.periodicidadN;
    html += '<p class="dato">Ritmo: ' + plural(g.periodicidadN, 'acción', 'acciones') + ' cada ' + plural(g.periodicidadX, 'día', 'días') + '.<br>' +
      (alDia ? '<span class="c-verde">Al día.</span>' : '<span class="tenue">Llevas ' + llevo + ' de ' + g.periodicidadN + ' en esta ventana.');
    if (!alDia && g.estadoGlobo === 'activo') {
      if (enGracia(g, sumarDias(dia, 1))) html += ' Recién inflado: no sube antes del ' + fechaCorta(sumarDias(g.graciaDesde || g.creadoEn, g.periodicidadX + 1)) + '.';
      else html += ' Sin eso, mañana sube un poco.';
    }
    html += (alDia ? '' : '</span>') + '</p>';

    const r = g.rescate;
    if (r && r.terminadoEn) {
      html += '<p class="dato c-amarillo">La paloma lo trajo de vuelta hoy.</p>';
    } else if (r) {
      const hechos = r.diasCumplidos.length, faltan = Math.max(0, r.diasRequeridos - hechos);
      html += '<p class="dato c-amarillo">Paloma en camino: ' + hechos + ' de ' + plural(r.diasRequeridos, 'día', 'días') + '.</p>' +
        '<div class="perdigones">' + '<i class="comido"></i>'.repeat(hechos) + '<i></i>'.repeat(faltan) + '</div>' +
        '<p class="dato tenue">' + (r.diasCumplidos.includes(dia)
          ? 'Hoy ya contó. La paloma avanza un tramo por día, no por tarea.'
          : 'Hoy todavía no cuenta: completa una tarea y baja un tramo.') + '</p>';
    } else if (g.altura > 0.005 && g.estadoGlobo === 'activo') {
      html += '<p class="dato tenue">Completa una tarea y sale una paloma a buscarlo. Desde aquí son ' + plural(diasParaRescatar(g, g.altura), 'día distinto', 'días distintos') + '.</p>';
    }
    html += '<p class="dato tenue">' + (g.material === 'vidrio' ? 'Vidrio: no rebota, sube más rápido.' : 'Caucho: rebota, perdona.') + ' Peso ' + g.peso + '.</p>';
  }
  return html + '</div>';
}
function bloqueHistorial(g, v) {
  const todas = accionesDe(g).filter((a) => a.estado === 'completada' && a.completadaEn)
    .sort((a, b) => (a.completadaEn < b.completadaEn ? 1 : -1)), hechas = todas.slice(0, v.cuantasHechas || 6), faltan = todas.length - hechas.length;
  const rescates = estado.rescates.filter((r) => r.globoId === g.id).sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 6);
  if (!hechas.length && !rescates.length) return '';
  let html = '<div class="bloque"><h3>HISTORIAL</h3>';
  if (hechas.length) {
    html += '<span class="rotulo-campo">Últimas veces que lo tocaste</span>';
    for (const a of hechas) {
      html += '<div class="fila-historia"><span class="dato tenue">' + fechaCorta(diaDeAccion(a)) + '</span><span class="dato">' + escapar(a.titulo) + '</span>' +
        (g.estadoGlobo === 'activo' && !serieViva(a) ? '<button class="boton mini" data-accion="repetir" data-id="' + a.id + '" title="Volver a ponerla como pendiente" aria-label="Repetir: ' + escapar(a.titulo) + '">OTRA VEZ</button>' : '<span></span>') + botonEliminar(a) + '</div>';
    }
    if (faltan) html += '<button class="enlace" data-accion="ver-mas-hechas">ver más (' + faltan + ')</button>';
  }
  if (rescates.length) {
    html += '<span class="rotulo-campo" style="margin-top:14px">Rescates</span>';
    for (const r of rescates) {
      html += '<div class="fila-historia"><span class="dato tenue">' + fechaCorta(r.fecha) + '</span><span class="dato">' + (r.sinRescate ? 'Sin rescate (' + MOTIVOS[r.motivo] + ')' : 'desde ' + r.alturaInicial.toFixed(2) + ', ' +
        plural(r.diasRequeridos, 'día', 'días') + '. ' + (r.terminado ? (MOTIVOS[r.motivo] || 'Sin motivo anotado') : 'Quedó a medias' + (r.motivo ? ' (' + MOTIVOS[r.motivo] + ')' : ''))) + '</span><span></span></div>';
    }
  }
  return html + '</div>';
}
function plantillaGlobo(v) {
  const g = buscarGlobo(v.id);
  if (!g) return cabeza('GLOBO') + '<div class="v-cuerpo"></div>';
  const soltado = g.estadoGlobo === 'soltado', padre = esPadre(g), propias = tieneTareasPropias(g);
  const dueno = g.padreId ? buscarGlobo(g.padreId) : null;
  let html = cabeza((dueno ? '<span class="migas">' + escapar(dueno.nombre) + ' /</span>' : '') + escapar(g.nombre),
    '<canvas class="icono-globo" width="14" height="19" data-color="' + g.color + '" data-material="' + g.material + '"></canvas>',
    soltado ? '' : '<button class="boton" data-accion="editar" data-id="' + g.id + '">EDITAR</button>');
  html += '<div class="v-cuerpo">';
  if (soltado) {
    html += '<div class="bloque"><h3>GLOBO SOLTADO</h3><p class="dato">Lo soltaste el ' + fechaCorta(g.soltadoEn || hoy()) + '. Su historial sigue aquí.</p>' +
      '<div class="botones"><button class="boton principal" data-accion="recuperar" data-id="' + g.id + '">VOLVER A AGARRARLO</button>' +
      '<button class="boton suave" data-accion="eliminar-globo" data-id="' + g.id + '">ELIMINAR GLOBO</button></div></div>';
  }
  if ((!padre || propias) && !soltado) html += bloqueTareas(g, v, padre ? 'TAREAS PROPIAS' : 'TAREAS');
  if (padre) html += bloqueRacimo(g, propias);
  html += bloqueEstado(g);
  if (g.notaProposito) html += '<div class="bloque"><h3>POR QUÉ IMPORTA</h3><p class="lectura">' + escapar(g.notaProposito) + '</p></div>';
  html += bloqueHistorial(g, v);
  if (!soltado) {
    html += '<div class="bloque"><div class="botones" style="margin-top:0"><button class="boton" data-accion="soltar" data-id="' + g.id + '">SOLTAR GLOBO</button>' +
      '<button class="boton suave" data-accion="eliminar-globo" data-id="' + g.id + '">ELIMINAR GLOBO</button></div>' +
      '<p class="dato tenue">Soltarlo lo guarda en el archivo con su historial. Eliminarlo lo borra del todo.</p></div>';
  }
  return html + '</div>';
}

/* --- Elegir un color: los de siempre, la paleta amplia y "otro color", el selector del sistema ---
   accion: qué función de "acciones" recibe el color (en data-valor o en el value del selector). */
function htmlPaleta(elegido, accion, rapidos) {
  const igualA = (c) => c.toLowerCase() === (elegido || '').toLowerCase();
  const muestra = (c) => '<button type="button" class="muestra' + (igualA(c) ? ' elegido' : '') + '" style="--c:' + c + '" data-accion="' + accion + '" data-valor="' + c + '" aria-label="Color ' + c + '"></button>';
  return '<div class="paleta" data-paleta><div class="muestras">' + rapidos.map(muestra).join('') + '</div>' +
    '<div class="tonos">' + PALETA_AMPLIA.map((fila) => fila.map(muestra).join('')).join('') + '</div>' +
    '<label class="otro-color"><input type="color" data-color="' + accion + '" value="' + (elegido || '#FFFFFF').toLowerCase() + '"><span>Otro color…</span><b>' + (elegido || '') + '</b></label></div>';
}
// Marca el color elegido sin repintar el panel
function marcarColor(paleta, color) {
  for (const m of paleta.querySelectorAll('.muestra')) m.classList.toggle('elegido', m.dataset.valor.toLowerCase() === color.toLowerCase());
  paleta.querySelector('input[type=color]').value = color.toLowerCase();
  paleta.querySelector('.otro-color b').textContent = color.toUpperCase();
}

/* --- 6.3 Crear o editar un globo. Solo el nombre es obligatorio. --- */
function plantillaFormulario(v) {
  const g = v.id ? buscarGlobo(v.id) : null;
  if (!v.borrador) {
    v.borrador = g ? { color: g.color, peso: g.peso, material: g.material }
      : { color: PALETA_GLOBOS[estado.globos.length % PALETA_GLOBOS.length], peso: 3, material: 'caucho' };
    v.antes = Object.assign({}, v.borrador);
  }
  const b = v.borrador;
  const tieneHijos = g ? estado.globos.some((x) => x.padreId === g.id) : false;   // un globo con hijos no puede ser hijo: dos niveles
  const candidatos = tieneHijos ? [] : estado.globos.filter((p) => p.estadoGlobo === 'activo' && !p.padreId && (!g || p.id !== g.id));
  const padreActual = g ? (g.padreId || '') : (v.padreId || '');
  const elegido = (condicion) => (condicion ? ' elegido' : '');

  let html = cabeza(g ? 'EDITAR GLOBO' : 'NUEVO GLOBO') + '<div class="v-cuerpo"><form data-form="globo" class="bloque" autocomplete="off">';
  html += '<label class="campo"><span>Nombre</span><input type="text" name="nombre" maxlength="40" required placeholder="Ej.: Familia" enterkeyhint="done" value="' + escapar(g ? g.nombre : '') + '"></label>';
  html += '<p class="error-suave oculto" id="error-nombre"></p>';
  html += '<span class="rotulo-campo">Color</span>' + htmlPaleta(b.color, 'elegir-color', PALETA_GLOBOS);

  html += '<details' + (g ? ' open' : '') + '><summary>Más opciones</summary>';
  html += '<span class="rotulo-campo">Ritmo</span><div class="ritmo"><input type="number" name="n" min="1" max="99" value="' + (g ? g.periodicidadN : 1) + '" aria-label="Acciones"> acciones cada ' +
    '<input type="number" name="x" min="1" max="365" value="' + (g ? g.periodicidadX : 7) + '" aria-label="Días"> días</div>';
  html += '<span class="rotulo-campo">Peso (cuánto importa)</span><div class="pesos">' + [1, 2, 3, 4, 5].map((p) =>
    '<button type="button" class="peso' + elegido(p === b.peso) + '" data-accion="elegir" data-campo="peso" data-valor="' + p + '" aria-label="Peso ' + p + '"><i style="width:' + (4 + p * 5) + 'px;height:' + (4 + p * 5) + 'px"></i></button>').join('') + '</div>';
  html += '<span class="rotulo-campo">Material</span><div class="materiales">' +
    '<button type="button" class="material' + elegido(b.material === 'caucho') + '" data-accion="elegir" data-campo="material" data-valor="caucho"><b>Caucho</b><span>rebota, perdona</span></button>' +
    '<button type="button" class="material' + elegido(b.material === 'vidrio') + '" data-accion="elegir" data-campo="material" data-valor="vidrio"><b>Vidrio</b><span>no rebota, sube más rápido</span></button></div>';
  if (candidatos.length) {
    html += '<label class="campo"><span>Globo padre</span><select name="padre"><option value=""' + (padreActual ? '' : ' selected') + '>Ninguno</option>' + candidatos.map((p) =>
      '<option value="' + p.id + '"' + (p.id === padreActual ? ' selected' : '') + '>' + escapar(p.nombre) + '</option>').join('') + '</select></label>';
  }
  if (g && esPadre(g)) {
    html += '<span class="rotulo-campo">¿Se compensan entre sí sus hijos?</span>' +
      '<input type="range" name="compensacion" min="0" max="100" step="1" value="' + g.compensacion + '" data-deslizador="compensacion-formulario" aria-label="¿Se compensan entre sí?">' +
      '<div class="extremos"><span>NADA</span><span>TOTALMENTE</span></div><p class="dato" id="vivo-frase-formulario" style="margin-bottom:16px">' + fraseCompensacion(g.compensacion) + '</p>';
  }
  html += '<label class="campo"><span>Por qué importa (opcional)</span><textarea name="nota" rows="3" maxlength="600">' + escapar(g ? g.notaProposito : '') + '</textarea></label>';
  html += '</details>';
  html += '<div class="botones"><button class="boton principal">' + (g ? 'GUARDAR' : 'INFLAR GLOBO') + '</button>' +
    '<button type="button" class="boton suave" data-accion="cerrar">CANCELAR</button></div></form></div>';
  return html;
}

function plantillaArchivo() {
  const soltados = estado.globos.filter((g) => g.estadoGlobo === 'soltado');
  let html = cabeza('ARCHIVO') + '<div class="v-cuerpo"><div class="bloque"><h3>GLOBOS SOLTADOS</h3>';
  if (!soltados.length) html += '<p class="dato tenue">No hay globos soltados.</p>';
  for (const g of soltados) {
    html += '<button class="fila-hijo" data-accion="abrir-globo" data-id="' + g.id + '"><i class="punto" style="background:' + g.color + '"></i>' +
      '<span class="nombre">' + escapar(g.nombre) + '</span><span class="dato tenue">' + fechaCorta(g.soltadoEn || hoy()) + '</span></button>';
  }
  return html + '<p class="dato tenue" style="margin-top:12px">Soltar no borra nada. Toca un globo para ver su historial, volver a agarrarlo o eliminarlo del todo.</p></div></div>';
}
function plantillaConfirmar(v) {
  // Con "escribir", además hay que teclear esa palabra
  return cabeza(v.titulo) + '<div class="v-cuerpo"><form class="bloque" data-form="confirmar" autocomplete="off"><p class="dato">' + v.texto + '</p>' +
    (v.escribir ? '<label class="campo"><span>Para confirmar, escribe ' + v.escribir + '</span><input type="text" name="palabra" autocapitalize="characters" enterkeyhint="done"></label>' : '') +
    '<div class="botones"><button class="boton principal">' + v.si + '</button>' +
    '<button type="button" class="boton suave" data-accion="cerrar">CANCELAR</button></div></form></div>';
}

// El panel de pruebas se añade a esta lista en 15-pruebas.js
const PLANTILLAS = { globo: plantillaGlobo, formulario: plantillaFormulario, archivo: plantillaArchivo, confirmar: plantillaConfirmar };
