/* GLOBOS — pruebas/07-apariencia.js
   Los catálogos de ropa, fondos, íconos y colores. Avisan si una prenda nueva quedó mal escrita. */
'use strict';

grupo('Ropa, fondos y perfil');
const TODA_LA_ROPA = PARTES.flatMap((p) => ROPA[p.id].map((prenda) => ({ parte: p.id, prenda: prenda })));
function revisarDibujo(que, dibujo, colores, ancho) {
  dibujo.forEach((fila, i) => {
    if (fila.length !== ancho) throw new Error(que + ', fila ' + (i + 1) + ': tiene ' + fila.length + ' columnas y deben ser ' + ancho);
    for (const letra of fila) if (letra !== '.' && !colores[letra]) throw new Error(que + ', fila ' + (i + 1) + ': la letra ' + letra + ' no tiene color');
  });
}
prueba('cada prenda está bien dibujada y todas sus letras tienen color', () => {
  for (const { parte, prenda } of TODA_LA_ROPA) {
    revisarDibujo(parte + '/' + prenda.id, prenda.dibujo, Object.assign({}, PIELES[0].colores, prenda.colores), prenda.x === undefined ? NINO_ANCHO : prenda.dibujo[0].length);
    for (const letra in prenda.tinte) if (!prenda.colores[letra]) throw new Error(prenda.id + ': el tinte nombra ' + letra + ', que no existe');
    const x = prenda.x || 0;
    if (x < -NINO_MARGEN.x || x + prenda.dibujo[0].length > NINO_ANCHO + NINO_MARGEN.x || prenda.y < -NINO_MARGEN.y || prenda.y + prenda.dibujo.length > NINO_ALTO) throw new Error(prenda.id + ' se sale del lienzo');
  }
  for (const p of PEINADOS) revisarDibujo('peinado ' + p.id, p.dibujo, { H: '#000000', h: '#000000' }, NINO_ANCHO);
  for (const id in ICONOS_PERFIL) { igual(ICONOS_PERFIL[id].dibujo.length, 10, id); revisarDibujo('ícono ' + id, ICONOS_PERFIL[id].dibujo, ICONOS_PERFIL[id].colores, 10); }
  revisarDibujo('cuerpo', CUERPO, PIELES[0].colores, NINO_ANCHO);
});
prueba('no hay dos con el mismo id, y los conjuntos usan prendas que existen', () => {
  const sinRepetir = (lista, que) => igual(new Set(lista.map((x) => x.id)).size, lista.length, que);
  for (const p of PARTES) sinRepetir(ROPA[p.id], p.id);
  sinRepetir(CONJUNTOS, 'conjuntos'); sinRepetir(PIELES, 'pieles'); sinRepetir(PEINADOS, 'peinados');
  for (const c of CONJUNTOS) for (const parte in c.prendas) if (!prendaDe(parte, c.prendas[parte])) throw new Error(c.id + ' pide ' + parte + '/' + c.prendas[parte]);
});
prueba('todos los colores de la paleta los acepta la nube, y ninguno se repite', () => {
  const todos = PALETA_AMPLIA.flat();
  for (const c of todos.concat(PALETA_GLOBOS)) if (!/^#[0-9A-Fa-f]{6}$/.test(c)) throw new Error('mal escrito: ' + c);
  for (const fila of PALETA_AMPLIA) igual(fila.length, 10);
  igual(new Set(todos).size, todos.length);
});
prueba('sin nada guardado se ve como siempre', () => {
  const a = apariencia();
  igual([a.prendas.torso, a.prendas.extra, a.prendas.cabeza, a.lugar, a.hora, a.perfil.tipo], ['buzo', 'mochila', null, 'cordillera', 'noche', 'muneco']);
});
prueba('lo que ya no existe se cambia por lo de siempre, sin dañar lo demás', () => {
  estado.dispositivo.apariencia = { piel: 'no-existe', prendas: { torso: 'no-existe', cabeza: 'corona', cara: 'no-existe' }, tintes: { cabeza: 'rojo', torso: '#123456' }, lugar: 'luna', hora: 'auto', perfil: { tipo: 'foto', imagen: 'http://malo' } };
  const a = apariencia();
  igual([a.piel, a.prendas.torso, a.prendas.cabeza, a.prendas.cara, a.lugar, a.hora], ['canela', 'buzo', 'corona', null, 'cordillera', 'auto']);
  igual([a.tintes, a.perfil.tipo, a.perfil.imagen], [{ torso: '#123456' }, 'muneco', null]);
});
prueba('se guarda en el dispositivo, vuelve al abrir y no viaja a la nube', async () => {
  cambiarApariencia(vestirConjunto(CONJUNTOS.find((c) => c.id === 'rana')));
  cambiarApariencia({ lugar: 'hong-kong', hora: 'dia' }); guardarAjustes();
  await almacen.terminar();
  igual(enDisco('dispositivo').apariencia.lugar, 'hong-kong'); igual(enDisco('ajustes').apariencia, undefined);
  estado.dispositivo.apariencia = null;
  await reabrir();
  igual([apariencia().prendas.torso, apariencia().lugar, apariencia().hora], ['traje-rana', 'hong-kong', 'dia']);
});
prueba('cada lugar se puede pintar a cualquier hora y en cualquier tamaño', () => {
  for (const lugar in LUGARES) for (const hora in HORAS) for (const [W, H] of [[116, 76], [150, 380], [640, 300]]) {
    usarColores(lugar, hora);
    LUGARES[lugar].pintar(lienzoNuevo(W, H).getContext('2d'), W, H, H - 25, hora);
    for (const nombre in PAISAJE) for (const color of [].concat(PAISAJE[nombre])) if (color === undefined) throw new Error(lugar + ' ' + hora + ': falta ' + nombre);
  }
  usarColores('cordillera', 'noche');
});
prueba('los colores oscuros se aclaran para leerse en los paneles, y los claros no cambian', () => {
  igual(colorLegible('#FFD23B'), '#FFD23B');
  for (const c of PALETA_AMPLIA.flat()) if (claridad(aRgb(colorLegible(c))) < 0.42) throw new Error('no se lee: ' + c);
});
