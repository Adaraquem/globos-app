/* GLOBOS — js/14-acciones.js   (el orden de carga está en index.html)
   Qué hace cada botón, formulario, tecla y toque. */
'use strict';

/* --- Lo que hace cada botón --- */
const acciones = {
  nuevo() {
    abrirVentana({ tipo: 'formulario', id: null, padreId: escena.padreAbierto });
    setTimeout(() => { const campo = ventana.querySelector('input[name=nombre]'); if (campo) campo.focus(); }, 320);
  },
  cerrar() {
    if (vista && vista.volverA) { vista = vista.volverA; pintarVentana(true); sonido.cerrar(); }
    else cerrarVentana();
  },
  'abrir-globo'(el) { abrirVentana({ tipo: 'globo', id: el.dataset.id, volverA: vista && vista.tipo !== 'formulario' ? vista : null }); },
  'abrir-padre'() { abrirVentana({ tipo: 'globo', id: escena.padreAbierto }); },
  editar(el) { abrirVentana({ tipo: 'formulario', id: el.dataset.id, volverA: vista }); },
  archivo() { abrirVentana({ tipo: 'archivo' }); },
  volver() { cambiarDePantalla(null); },
  sonido() {
    estado.dispositivo.sonido = !estado.dispositivo.sonido;
    guardarDispositivo(); pintarBarra(); sonido.moneda();
  },
  soltar(el) {
    const g = buscarGlobo(el.dataset.id);
    if (!g) return;
    abrirVentana({
      tipo: 'confirmar', titulo: 'SOLTAR GLOBO', si: 'SOLTARLO', volverA: vista,
      texto: 'Soltar es una decisión, no un descuido. «' + escapar(g.nombre) + '» sale del cielo y queda en el archivo con todo su historial. Puedes volver a agarrarlo cuando quieras.',
      alAceptar: () => { if (buscarGlobo(g.id)) ejecutarSoltar(buscarGlobo(g.id)); },     // otra vez por su id: pudo llegar algo de otro dispositivo
    });
  },
  'eliminar-globo'(el) {
    const g = buscarGlobo(el.dataset.id);
    if (!g) return;
    const tareas = accionesDe(g).length, hijos = estado.globos.filter((x) => x.padreId === g.id).length, despues = vista.volverA || null;
    abrirVentana({
      tipo: 'confirmar', id: g.id, titulo: 'ELIMINAR GLOBO', si: 'ELIMINARLO', volverA: vista,
      texto: '«' + escapar(g.nombre) + '» se borra con ' + (tareas ? plural(tareas, 'tarea', 'tareas') + ' y ' : '') + 'todo su historial' +
        (AlmacenSincronizado.vinculado() ? ', aquí y en tus otros dispositivos' : '') + '. No se puede deshacer.' +
        (hijos ? '<br><br>' + (hijos === 1 ? 'El globo que tiene adentro no se borra: sale' : 'Los ' + hijos + ' globos que tiene adentro no se borran: salen') + ' del racimo.' : '') +
        (g.estadoGlobo === 'activo' ? '<br><br>Si solo quieres sacarlo del cielo, mejor suéltalo: así conservas su historial.' : ''),
      alAceptar: () => { if (buscarGlobo(g.id)) ejecutarEliminar(buscarGlobo(g.id), despues); },
    });
  },
  recuperar(el) {
    const g = buscarGlobo(el.dataset.id);
    if (!g) return;
    recuperarGlobo(g);
    escena.recienInflado = g.id;
    cerrarVentana(true);
    sonido.inflar();
    refrescar();
    avisar('«' + g.nombre + '» vuelve al cielo.');
  },

  // Completar una tarea: lo único que cuenta como atender un globo.
  marcar(el) {
    const accion = estado.acciones.find((a) => a.id === el.dataset.id);
    if (!accion) return;
    const globo = buscarGlobo(accion.globoId);
    const resultado = completarAccion(accion);
    const clave = claveVisibleDe(globo), v = clave ? escena.vis[clave] : null;
    const sobreElGlobo = v && v.geo ? [v.geo.cx, v.geo.cy - v.geo.alto / 2 - 9] : null;

    if (resultado.salioPaloma || resultado.avanzo) {
      // Hubo movimiento: se cierra el panel para que se vea la paloma.
      cerrarVentana(true);
      if (v) {
        if (resultado.salioPaloma) {
          v.paloma = { estado: 'saliendo', t0: escena.tiempo };
          v.congeladoHasta = escena.tiempo + 1.3;     // el globo espera a que llegue la paloma
        }
        if (sobreElGlobo) textoFlotante(resultado.salioPaloma ? 'PALOMA EN CAMINO' : '+1 DIA', sobreElGlobo[0], sobreElGlobo[1], '#F2F0FF');
        v.celebrar = resultado.termino && !v.item.esRacimo;
      }
      if (resultado.salioPaloma) sonido.paloma(); else sonido.tramo();
      refrescar();
      if (resultado.salioPaloma) setTimeout(() => preguntarMotivo(globo.id), 2400);
    } else {
      sonido.moneda();
      if (v && sobreElGlobo) { v.brinco = escena.tiempo; textoFlotante('+1', sobreElGlobo[0], sobreElGlobo[1], '#4DE08A'); }
      refrescar();
      if (rescateActivo(globo)) avisar('Hoy ya contó. La paloma avanza un tramo por día, no por tarea.');
      else if (resultado.vuelve) avisar('«' + accion.titulo + '» vuelve ' + (diasEntre(hoy(), resultado.vuelve) === 1 ? 'mañana.' : 'el ' + fechaCorta(resultado.vuelve) + '.'));
    }
  },
  desmarcar(el) {
    const accion = estado.acciones.find((a) => a.id === el.dataset.id);
    if (!accion) return;
    descompletarAccion(accion);
    const globo = buscarGlobo(accion.globoId);
    if (motivoPendiente && (!globo || !globo.rescate)) cerrarPregunta();
    sonido.toque();
    refrescar();
  },
  'abrir-tarea'(el) { if (vista) { vista.tareaAbierta = el.dataset.id || null; pintarVentana(); } },
  'eliminar-tarea'(el) {
    const buscar = () => estado.acciones.find((a) => a.id === el.dataset.id), accion = buscar();
    if (!accion || !vista) return;
    const panel = vista, hecha = accion.estado === 'completada';
    abrirVentana({
      tipo: 'confirmar', id: panel.id, titulo: 'ELIMINAR TAREA', si: 'ELIMINARLA', volverA: panel,
      texto: '«' + escapar(accion.titulo) + '»' + (hecha ? ', del ' + fechaCorta(diaDeAccion(accion)) + ',' : '') + ' se borra. No se puede deshacer.' +
        (hecha ? '<br><br>La altura y las rachas del globo se recalculan como si nunca la hubieras hecho.' : '') +
        (accion.repite && !hecha ? '<br><br>Tampoco se volverá a repetir.' : '') +
        (accion.repite && hecha && serieViva(accion) ? '<br><br>La próxima vez que toca sigue en la lista.' : ''),
      alAceptar: () => {
        const sigue = buscar(), globo = sigue && buscarGlobo(sigue.globoId), antes = globo ? globo.altura : 0;
        if (sigue) quitarAccion(sigue);
        if (motivoPendiente && !(globo && globo.rescate)) cerrarPregunta();
        panel.tareaAbierta = null;
        vista = panel;
        sonido.toque();
        refrescar(true);
        pintarVentana(true);
        avisar('Tarea eliminada.' + (globo && Math.abs(globo.altura - antes) > 0.0005 ? ' Sin ella, «' + globo.nombre + '» cambió de altura.' : ''));
      },
    });
  },
  'ver-mas-hechas'() { if (vista) { vista.cuantasHechas = (vista.cuantasHechas || 6) + 20; pintarVentana(); } },
  repetir(el) {
    const accion = estado.acciones.find((a) => a.id === el.dataset.id);
    const globo = accion && buscarGlobo(accion.globoId);
    if (!globo) return;
    crearAccion(globo, accion.titulo, accion.repite);
    sonido.toque();
    refrescar();
    const cuerpo = ventana.querySelector('.v-cuerpo');
    if (cuerpo) cuerpo.scrollTop = 0;
  },
  elegir(el) {
    if (!vista || !vista.borrador) return;
    vista.borrador[el.dataset.campo] = el.dataset.campo === 'peso' ? Number(el.dataset.valor) : el.dataset.valor;
    for (const hermano of el.parentElement.children) hermano.classList.toggle('elegido', hermano === el);
    sonido.toque();
  },

  'elegir-color'(el, e, color) {
    if (!vista || !vista.borrador) return;
    vista.borrador.color = color || el.dataset.valor;
    marcarColor(el.closest('[data-paleta]'), vista.borrador.color);
    if (!color) sonido.toque();
  },

  motivo(el) {
    const pendiente = motivoPendiente;
    if (!pendiente) { cerrarPregunta(); return; }
    const motivo = el.dataset.motivo || null;
    if (motivo) fijarMotivo(pendiente.globoId, pendiente.iniciadoEn, motivo);
    sonido.toque();
    const g = buscarGlobo(pendiente.globoId);
    if (motivo === 'dejo-de-importarme' && g) {
      // Si dejó de importar, se ofrece soltarlo deliberadamente en vez de rescatarlo.
      $('pregunta').innerHTML = '<p class="p-titulo">Si ya no te importa, puedes soltarlo</p>' +
        '<p class="p-globo">Soltar es una decisión, no un descuido. «' + escapar(g.nombre) + '» quedaría en el archivo con su historial.</p>' +
        '<div class="p-opciones"><button class="boton" data-accion="soltar-por-motivo">SOLTARLO</button>' +
        '<button class="boton" data-accion="seguir-rescatando">SEGUIR RESCATÁNDOLO</button></div>';
      return;
    }
    cerrarPregunta();
    if (vista) pintarVentana();
  },
  'soltar-por-motivo'() {
    const g = motivoPendiente && buscarGlobo(motivoPendiente.globoId);
    cerrarPregunta();
    if (g) ejecutarSoltar(g);
  },
  'seguir-rescatando'() { cerrarPregunta(); sonido.toque(); },

  // Cinco toques seguidos en la fecha abren el panel de pruebas.
  fecha() {
    const t = Date.now();
    acciones._toques = (acciones._toques || []).filter((x) => t - x < 2500);
    acciones._toques.push(t);
    if (acciones._toques.length >= 5) { acciones._toques = []; abrirVentana({ tipo: 'pruebas' }); }
  },

  adelantar(el) { adelantarReloj(Number(el.dataset.dias)); },
  'reloj-real'() {
    estado.dispositivo.desfaseDias = 0;
    estado.dispositivo.ultimoDiaVisto = hoy();
    guardarDispositivo(); recalcularTodo(); refrescar();
    avisar('Reloj en la fecha real. Los globos esperan a que el tiempo real los alcance.');
  },
  'restablecer-parametros'() {
    cambiarParametros(PARAMETROS_POR_DEFECTO);
    refrescar();
  },
  'globos-de-prueba'() { crearGlobosDePrueba(); cerrarVentana(true); sonido.inflar(); },
  exportar() { exportarCopia(); },
  importar() { $('archivo-importar').click(); },
  'borrar-todo'() {
    if (AlmacenSincronizado.vinculado()) {
      confirmarEnTodos('BORRAR TODO', 'Esto borra todos los globos, tareas e historial de tu cuenta, en la nube y en todos tus dispositivos.', { globos: [], ajustes: estado.ajustes });
      return;
    }
    abrirVentana({
      tipo: 'confirmar', titulo: 'BORRAR TODO', si: 'BORRAR TODO', volverA: { tipo: 'pruebas' },
      texto: 'Esto borra de este navegador todos los globos, tareas e historial, y deja la app vacía. No se puede deshacer. Si quieres conservarlos, exporta una copia antes.',
      alAceptar: async () => {
        if (await almacen.borrarTodo()) location.reload();
        else avisar('No se pudo borrar. Inténtalo de nuevo.');
      },
    });
  },
};

// Lee el campo "Se repite" de un formulario de tarea
function leerRepeticion(form) {
  const valor = form.elements.repite ? form.elements.repite.value : '';
  if (!valor) return null;
  if (valor === 'otro') return normalizarRepeticion({ cada: form.elements.cada.value, unidad: form.elements.unidad.value });
  const partes = valor.split('-');
  return normalizarRepeticion({ unidad: partes[0], cada: partes[1] });
}

/* --- Lo que hace cada formulario al enviarse --- */
const formularios = {
  'nueva-tarea'(form) {
    const globo = buscarGlobo(form.dataset.id);
    const titulo = form.elements.titulo.value.trim();
    if (!globo || !titulo) return;
    crearAccion(globo, titulo, leerRepeticion(form));
    sonido.toque();
    refrescar();
    const campo = ventana.querySelector('[data-form="nueva-tarea"] input');
    if (campo) campo.focus();
  },
  tarea(form) {
    const accion = estado.acciones.find((a) => a.id === form.dataset.id);
    const titulo = form.elements.titulo.value.trim();
    if (accion && !titulo) return;
    if (vista) vista.tareaAbierta = null;
    if (!accion) { avisar('Esa tarea ya no está: se quitó en otro dispositivo.'); refrescar(); return; }
    const campos = form.elements;
    if (seCambio(campos.titulo)) accion.titulo = titulo;
    if (seCambio(campos.nota)) accion.nota = campos.nota.value.trim();
    if (seCambio(campos.vence)) accion.vence = campos.vence.value || null;
    if (seCambio(campos.repite) || seCambio(campos.cada) || seCambio(campos.unidad)) {
      accion.repite = leerRepeticion(form);
      if (accion.repite) accion.serie = accion.serie || accion.id;
      else delete accion.serie;
    }
    almacen.guardarAccion(accion);
    sonido.toque();
    refrescar();
  },
  globo(form) {
    const v = vista;
    const g = v.id ? buscarGlobo(v.id) : null;
    const nombre = form.elements.nombre.value.trim();
    if (!nombre) return;
    const padreId = form.elements.padre ? (form.elements.padre.value || null) : (g ? g.padreId : (v.padreId || null));
    // Dos globos pueden llamarse igual solo si tienen padres distintos
    const repetido = estado.globos.find((x) => x !== g && (x.padreId || null) === padreId && x.nombre.trim().toLowerCase() === nombre.toLowerCase());
    if (repetido) {
      const error = $('error-nombre');
      error.textContent = repetido.estadoGlobo === 'soltado' ? 'Ese nombre lo tiene un globo que soltaste. Elimínalo en ARCHIVO, o usa otro nombre.'
        : 'Ya hay un globo con ese nombre ahí. Cámbiale algo para distinguirlos.';
      error.classList.remove('oculto');
      return;
    }
    const datos = {
      nombre: nombre, color: v.borrador.color, peso: v.borrador.peso, material: v.borrador.material,
      periodicidadN: entero(form.elements.n.value, 1, 99, 1), periodicidadX: entero(form.elements.x.value, 1, 365, 7),
      padreId: padreId, notaProposito: form.elements.nota.value.trim(),
    };
    if (form.elements.compensacion) datos.compensacion = entero(form.elements.compensacion.value, 0, 100, 50);
    if (g) {
      const campos = form.elements, tocado = {
        nombre: seCambio(campos.nombre), color: v.borrador.color !== v.antes.color, peso: v.borrador.peso !== v.antes.peso, material: v.borrador.material !== v.antes.material,
        periodicidadN: seCambio(campos.n), periodicidadX: seCambio(campos.x), notaProposito: seCambio(campos.nota),
        padreId: !!campos.padre && seCambio(campos.padre), compensacion: !!campos.compensacion && seCambio(campos.compensacion),
      };
      for (const campo in datos) if (!tocado[campo]) delete datos[campo];
      editarGlobo(g, datos);
      sonido.moneda();
      vista = v.volverA || null;
      if (!vista) ventana.classList.remove('abierta');
      refrescar();
      if (vista) pintarVentana(true);
    } else {
      const nuevo = crearGlobo(datos);
      escena.recienInflado = nuevo.id;
      setTimeout(() => { if (escena.recienInflado === nuevo.id) escena.recienInflado = null; }, 1500);
      cerrarVentana(true);
      sonido.inflar();
      refrescar();
      setTimeout(() => {
        const clave = claveVisibleDe(nuevo), vis = clave ? escena.vis[clave] : null;
        if (vis && vis.geo) textoFlotante('LISTO!', vis.geo.cx, vis.geo.cy - vis.geo.alto / 2 - 9, '#FFD23B');
      }, 850);
    }
  },
  adelantar(form) { adelantarReloj(Number(form.elements.dias.value)); },
  confirmar(form) {
    if (vista.escribir && form.elements.palabra.value.trim().toUpperCase() !== vista.escribir) avisar('Escribe ' + vista.escribir + ' para confirmar.');
    else vista.alAceptar();
  },
};

/* --- Escuchar al usuario --- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-accion]');
  if (!el || el.disabled) return;
  const funcion = acciones[el.dataset.accion];
  if (funcion) funcion(el, e);
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const funcion = formularios[form.dataset.form];
  if (funcion) funcion(form);
});
// El deslizador de compensación mueve el globo en vivo, sin repintar el panel
document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.dataset) return;
  if (el.dataset.color) { acciones[el.dataset.color](el, e, el.value.toUpperCase()); return; }      // "Otro color…"
  if (el.dataset.deslizador === 'compensacion') {
    const g = buscarGlobo(el.dataset.id);
    if (!g) return;
    g.compensacion = Number(el.value);
    const h = alturaDe(g);
    $('vivo-altura').textContent = h.toFixed(2);
    $('vivo-zona').textContent = zonaDeAltura(h);
    $('vivo-medidor').innerHTML = htmlMedidor(h);
    $('vivo-hijos').innerHTML = filasRacimo(g);
    $('vivo-frase').textContent = fraseCompensacion(g.compensacion);
    const animoNuevo = animoDelNino();
    if (animoNuevo !== escena.animo) { escena.animo = animoNuevo; }
    pintarMarcador();
  } else if (el.dataset.deslizador === 'compensacion-formulario') {
    $('vivo-frase-formulario').textContent = fraseCompensacion(Number(el.value));
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (!el.dataset) return;
  if (el.dataset.repite !== undefined) {
    // "Otro…" muestra los campos para escribir cada cuánto
    const otro = el.closest('form').querySelector('.repite-otro');
    if (otro) otro.classList.toggle('oculto', el.value !== 'otro');
    if (el.value === 'otro' && otro) otro.querySelector('input').focus();
  } else if (el.dataset.deslizador === 'compensacion') {
    const g = buscarGlobo(el.dataset.id);
    if (g) { recalcularTodo(); sonido.toque(); }   // anota el cambio en su historia y lo guarda
  } else if (el.dataset.parametro) {
    let valor = Number(el.value);
    if (!isFinite(valor)) return;
    if (el.dataset.parametro.indexOf('lambda') === 0) valor = limitar(valor, 0, 1);
    if (el.dataset.parametro.indexOf('dmax') === 0) valor = Math.max(1, Math.round(valor));
    cambiarParametros({ [el.dataset.parametro]: valor });
    refrescar();
  }
});

lienzo.addEventListener('click', (e) => {
  const v = globoEn(e.clientX, e.clientY);
  if (v) { abrirElemento(v.item); return; }
  if (tocaAlMuneco(e.clientX, e.clientY) && estado.globos.some((g) => g.estadoGlobo === 'activo')) { acciones.personalizar(); return; }
  if (vista) { cerrarVentana(); return; }
  if (!estado.globos.some((g) => g.estadoGlobo === 'activo')) acciones.nuevo();   // pantalla de título: tocar infla el primero
});
lienzo.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const v = globoEn(e.clientX, e.clientY);
  escena.seleccion = v ? v.clave : null;
  lienzo.style.cursor = v || tocaAlMuneco(e.clientX, e.clientY) ? 'pointer' : 'default';
});
lienzo.addEventListener('pointerleave', () => { escena.seleccion = null; });

// Teclado: flechas para elegir globo, Enter para abrirlo, N para uno nuevo, P para personalizar, Esc para cerrar
const CODIGO_SECRETO = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let teclasRecientes = [];
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if ($('pregunta').classList.contains('abierta')) cerrarPregunta();
    else if (vista) acciones.cerrar();
    else if (escena.padreAbierto) cambiarDePantalla(null);
    return;
  }
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  teclasRecientes.push(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  teclasRecientes = teclasRecientes.slice(-CODIGO_SECRETO.length);
  if (teclasRecientes.join(',') === CODIGO_SECRETO.join(',')) { teclasRecientes = []; abrirVentana({ tipo: 'pruebas' }); return; }
  if (vista || e.target.tagName === 'BUTTON') return;
  const lista = Object.keys(escena.vis).map((k) => escena.vis[k]).filter((v) => v.geo).sort((a, b) => a.x - b.x);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    if (!lista.length) return;
    const paso = e.key === 'ArrowRight' ? 1 : -1;
    let i = lista.findIndex((v) => v.clave === escena.seleccion);
    i = i < 0 ? (paso > 0 ? 0 : lista.length - 1) : (i + paso + lista.length) % lista.length;
    escena.seleccion = lista[i].clave;
    sonido.toque();
    e.preventDefault();
  } else if (e.key === 'Enter' || e.key === ' ') {
    const v = escena.seleccion ? escena.vis[escena.seleccion] : null;
    if (v) { abrirElemento(v.item); e.preventDefault(); }
  } else if (e.key === 'n' || e.key === 'N' || e.key === '+') {
    acciones.nuevo();
    e.preventDefault();
  } else if (e.key === 'p' || e.key === 'P') {
    acciones.personalizar();
    e.preventDefault();
  }
});
window.addEventListener('resize', ajustarLienzo);
