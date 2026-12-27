/* GLOBOS — js/15-pruebas.js   (el orden de carga está en index.html)
   Panel de pruebas oculto. */
'use strict';

/* ---------------------------------------------------------------------------
   9. PANEL DE PRUEBAS (oculto)
   Para comprobar la mecánica sin esperar días de verdad, y para calibrar.
   --------------------------------------------------------------------------- */
function adelantarReloj(dias) {
  dias = Math.round(dias);
  if (!(dias > 0) || protegidoPorLaNube()) return;
  estado.dispositivo.desfaseDias += dias;
  recalcularTodo();
  estado.dispositivo.ultimoDiaVisto = hoy();
  guardarDispositivo();
  sonido.tramo();
  refrescar();
  avisar('Reloj adelantado ' + plural(dias, 'día', 'días') + '. Hoy es ' + fechaCorta(hoy()) + '.');
}
function crearGlobosDePrueba() {
  if (protegidoPorLaNube()) return;
  const nombres = ['Ejercicio', 'Familia', 'Estudio', 'Lectura', 'Amigos', 'Dormir', 'Trabajo', 'Dinero', 'Casa', 'Música', 'Pareja', 'Salud'];
  const alturas = [0, 0.25, 0.58, 0, 0.87, 0.1, 0.44, 0.98, 0, 0.7, 0.33, 0];
  const poner = (datos, altura) => {
    const g = crearGlobo(Object.assign({ notaProposito: 'Globo de prueba.' }, datos));
    g.altura = altura; g.alturaAmanecer = altura; g.base.altura = altura;
    almacen.guardarGlobo(g);
    return g;
  };
  let salud = null;
  nombres.forEach((nombre, i) => {
    salud = poner({ nombre: nombre, color: PALETA_GLOBOS[i % PALETA_GLOBOS.length], peso: 1 + ((i * 2) % 5), material: i % 4 === 3 ? 'vidrio' : 'caucho' }, alturas[i]);
  });
  [['Comer bien', 0.1], ['Médico', 0.8], ['Caminar', 0.3]].forEach((par, i) => {
    poner({ nombre: par[0], color: PALETA_GLOBOS[(i + 2) % PALETA_GLOBOS.length], padreId: salud.id }, par[1]);
  });
  recalcularTodo();
  refrescar();
}
// Con la sesión iniciada, importar y borrar llegan a todos los dispositivos: antes se guarda
// una copia y hay que escribir la palabra.
function confirmarEnTodos(titulo, texto, datos) {
  abrirVentana({
    tipo: 'confirmar', titulo: titulo, si: titulo, escribir: 'BORRAR', volverA: { tipo: 'pruebas' }, texto: texto + ' Antes se descarga una copia de lo que hay ahora.',
    alAceptar: async () => {
      cerrarVentana(true);
      exportarCopia();
      avisar('Guardando una copia antes de seguir…');
      await new Promise((seguir) => setTimeout(seguir, 1500));      // recargar enseguida cortaría la descarga
      if (await almacen.reemplazarTodo(Object.assign({}, datos, { dispositivo: estado.dispositivo }))) location.reload();
      else avisar('No se pudo guardar el cambio. Inténtalo de nuevo.');
    },
  });
}
function exportarCopia() { descargarCopia(datosDeCopia(), 'globos-copia-'); }
function descargarCopia(datos, nombre) {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
  enlace.download = nombre + hoy() + '.json';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 3000);
}
$('archivo-importar').addEventListener('change', async (e) => {
  const archivo = e.target.files[0];
  e.target.value = '';
  if (!archivo) return;
  try {
    let contenido = null;
    try { contenido = JSON.parse(await archivo.text()); } catch (error) { /* no es JSON: leerCopia lo dice */ }
    const datos = leerCopia(contenido);
    if (AlmacenSincronizado.vinculado()) {
      if ((datos.dispositivo || {}).desfaseDias) throw new Error('Esa copia se hizo con el reloj de pruebas adelantado: tiene fechas que no han pasado. No puede ir a la nube.');
      confirmarEnTodos('IMPORTAR COPIA', 'Esto reemplaza todo lo que hay en tu cuenta por la copia (' + plural(datos.globos.length, 'globo', 'globos') + '), en la nube y en todos tus dispositivos.', datos);
      return;
    }
    abrirVentana({
      tipo: 'confirmar', titulo: 'IMPORTAR COPIA', si: 'REEMPLAZAR', volverA: { tipo: 'pruebas' },
      texto: 'Esto reemplaza todo lo que hay ahora en este navegador por la copia (' + plural(datos.globos.length, 'globo', 'globos') + '). No se puede deshacer.',
      alAceptar: async () => {
        if (await almacen.reemplazarTodo(datos)) location.reload();
        else avisar('No se pudo importar la copia. Inténtalo de nuevo.');
      },
    });
  } catch (error) {
    avisar(error.message);
  }
});
function plantillaPruebas() {
  const p = parametros(), desfase = estado.dispositivo.desfaseDias, dia = hoy();
  let html = cabeza('PANEL DE PRUEBAS') + '<div class="v-cuerpo">';

  html += '<div class="bloque"><h3>RELOJ</h3><p class="dato">Hoy en la app: ' + fechaCorta(dia) + ' ' + dia.slice(0, 4) + '.<br><span class="tenue">' +
    (desfase ? 'Va ' + plural(desfase, 'día', 'días') + ' por delante de la fecha real.' : 'Es la fecha real.') + '</span></p>' +
    '<div class="botones">' + [1, 3, 7, 30].map((n) => '<button class="boton" data-accion="adelantar" data-dias="' + n + '">+' + n + ' ' + (n === 1 ? 'DÍA' : 'DÍAS') + '</button>').join('') + '</div>' +
    '<form class="nueva-tarea" data-form="adelantar"><input type="number" name="dias" min="1" max="3650" placeholder="Otra cantidad de días" aria-label="Días a adelantar"><button class="boton">IR</button></form>' +
    (desfase ? '<div class="botones"><button class="boton suave" data-accion="reloj-real">VOLVER A LA FECHA REAL</button></div>' : '') + '</div>';

  html += '<div class="bloque"><h3>ALTURA DE CADA GLOBO</h3>';
  if (!estado.globos.length) html += '<p class="dato tenue">Todavía no hay globos.</p>';
  else {
    html += '<table class="alturas"><tr><th>Globo</th><th>Altura</th><th>Propia</th><th>Rescate</th><th>Ritmo</th></tr>';
    for (const g of estado.globos) {
      const r = g.rescate ? (g.rescate.terminadoEn ? 'hoy' : g.rescate.diasCumplidos.length + '/' + g.rescate.diasRequeridos) : '-';
      const alDia = contarAcciones(g, sumarDias(dia, 1 - g.periodicidadX), dia) >= g.periodicidadN;
      html += '<tr><td>' + (g.padreId ? '· ' : '') + escapar(g.nombre) + (g.estadoGlobo === 'soltado' ? ' (soltado)' : '') + '</td>' +
        '<td>' + alturaDe(g).toFixed(4) + '</td><td>' + (esPadre(g) ? (tieneTareasPropias(g) ? g.altura.toFixed(4) : 'no') : '=') + '</td>' +
        '<td>' + r + '</td><td>' + (esPadre(g) && !tieneTareasPropias(g) ? '-' : (alDia ? 'al día' : (enGracia(g, sumarDias(dia, 1)) ? 'gracia' : 'falta'))) + '</td></tr>';
    }
    html += '</table>';
  }
  html += '</div>';

  const campo = (rotulo, clave, paso) => '<label>' + rotulo + '<input type="number" step="' + paso + '" data-parametro="' + clave + '" value="' + p[clave] + '"></label>';
  html += '<div class="bloque"><h3>NÚMEROS DE LAS FÓRMULAS</h3><div class="parametros">' +
    campo('λ CAUCHO (SUBIDA)', 'lambdaCaucho', 0.01) + campo('λ VIDRIO (SUBIDA)', 'lambdaVidrio', 0.01) +
    campo('DMAX CAUCHO (DÍAS)', 'dmaxCaucho', 1) + campo('DMAX VIDRIO (DÍAS)', 'dmaxVidrio', 1) +
    campo('ρ EN "NADA"', 'rhoMin', 0.5) + campo('ρ EN "TOTALMENTE"', 'rhoMax', 0.5) + '</div>' +
    '<p class="dato tenue">Los cambios valen desde ya. La subida se aplica en los días que vengan.</p>' +
    '<div class="botones"><button class="boton suave" data-accion="restablecer-parametros">RESTABLECER</button></div></div>';

  html += '<div class="bloque"><h3>HERRAMIENTAS</h3><div class="botones" style="margin-top:0">' +
    '<button class="boton" data-accion="globos-de-prueba">CREAR 12 GLOBOS DE PRUEBA</button>' +
    '<button class="boton" data-accion="exportar">EXPORTAR COPIA</button>' +
    '<button class="boton" data-accion="importar">IMPORTAR COPIA</button>' +
    '<button class="boton suave" data-accion="borrar-todo">BORRAR TODO</button></div>' +
    '<p class="dato tenue">La copia sirve para guardar tus datos o pasarlos del celular al computador.' +
    (AlmacenSincronizado.vinculado() ? ' Con la sesión iniciada, importar y borrar cambian la nube y todos tus dispositivos.' : '') + '</p></div>';
  return html + '</div>';
}

PLANTILLAS.pruebas = plantillaPruebas;
