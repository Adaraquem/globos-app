# GLOBOS

Una app donde cada ámbito de tu vida es un globo. Si lo descuidas, se eleva; bajarlo cuesta días de constancia y una paloma.

## Cómo abrirla

Doble clic en `index.html`. Se abre en el navegador y funciona. No hay que instalar ni compilar nada.

Los datos se guardan en ese navegador. Si la abres en otro navegador o en otro dispositivo, empieza vacía (ver "Copia" más abajo), salvo que uses la nube.

## Instalarla como app

En su dirección publicada se puede instalar en el celular y en el computador: queda con su ícono, abre en su propia ventana y funciona sin red. El botón **INSTALAR** está en la pantalla de título y en el panel de la nube; en iPhone muestra los pasos de Safari. No sale si ya está instalada ni con doble clic. La guía: [docs/guia-fase-4.md](docs/guia-fase-4.md).

Se actualiza sola: abre siempre lo que tiene guardado y, si publicaste algo nuevo, lo usa la próxima vez que la abras o vuelvas a ella.

## La nube (opcional)

Con la sesión iniciada, los globos se guardan además en tu cuenta y aparecen solos en tus otros dispositivos. Se entra con el botón de la nube, arriba a la derecha. Ese botón solo aparece cuando hay un servidor configurado y la app se abre desde una dirección web, no con doble clic. Las guías para encenderlo: [docs/guia-fase-2.md](docs/guia-fase-2.md) y [docs/guia-fase-3.md](docs/guia-fase-3.md).

- La primera vez en cada dispositivo eliges con qué globos quedarte. No se mezclan: los otros se descargan como copia.
- Se sincroniza al abrir la app, al volver a ella, 2 segundos después de cada cambio, cada 5 minutos y con **SINCRONIZAR AHORA**.
- Sin red se sigue usando igual. Lo pendiente queda guardado y se sube cuando vuelve la red.
- Si todo va bien no se ve nada. Un **!** sobre la nube avisa de un problema: amarillo si se arregla solo (sin red), rojo si necesita que hagas algo.
- Si cambias lo mismo en dos dispositivos, gana **el último cambio, campo por campo**: el título de uno y la nota del otro se conservan los dos. Eliminar un globo o una tarea le gana a editarlos.
- **IMPORTAR COPIA** y **BORRAR TODO** cambian la nube y todos tus dispositivos. Antes descargan una copia y piden escribir "BORRAR".
- Con la sesión iniciada no se puede adelantar el reloj ni crear globos de prueba.

## Cómo se usa

- **+ NUEVO GLOBO** crea un globo. Basta con el nombre.
- **Tocar un globo** lo abre: primero sus tareas, luego su estado y su historial.
- **Completar una tarea** es lo único que cuenta como atender un globo. Abrirlo no cuenta.
- **Editar un globo**: el botón **EDITAR**, arriba en su panel. Se puede cambiar todo: nombre, color, cada cuántos días, peso, material y globo padre. En un racimo, entra a él y toca **RACIMO**.
- **Eliminar una tarea**: la caneca a su derecha, en la lista o en el historial (**ver más** muestra las viejas). Si ya estaba completada, la altura y las rachas se recalculan como si nunca la hubieras hecho.
- **Soltar o eliminar un globo**: los dos botones están al final de su panel. Soltarlo lo guarda en **ARCHIVO** con su historial y su nombre sigue ocupado. Eliminarlo lo borra con sus tareas y su historial, y el nombre queda libre. Los globos que tenga adentro no se borran: salen del racimo. No se puede deshacer.
- **Tareas que se repiten**: al crear una tarea (o al editarla) se elige en **SE REPITE** cada cuánto vuelve: cada día, cada 2 o 3 días, cada semana, cada 2 semanas, cada mes, u **Otro…** para escribir cuántos días, semanas o meses. Al completarla aparece sola la siguiente, contada desde el día en que la hiciste; mientras le llega el turno espera en **VUELVEN PRONTO** y no se puede marcar. Para dejar de repetirla, ábrela y elige "No se repite", o elimínala.
- **Rachas** (el botón de cuadritos, arriba a la derecha, o la tecla `R`): una rejilla por globo con los días que pasó en tu mano. Cada columna es una semana y cada casilla un día. Grande y de su color: en la mano. Más pequeña y apagada: elevado, como se ve el globo lejos en el cielo. Un puntito: ese día no estaba. El píxel claro en la esquina marca los días en que completaste una tarea. Toca un día para ver qué pasó. La lista muestra los globos de primer nivel: al tocar el calendario de un racimo (o **VER SUS HIJOS**) se abre un panel con los calendarios de sus hijos, los últimos tres meses. Ahí, tocar un día lo señala en todos para compararlos.
- **Un racimo** (globo con hijos) se abre como una pantalla propia. `< VOLVER` regresa.
- **Personalizar**: toca la foto de arriba a la izquierda, al muñeco, el botón de la camiseta o la tecla `P`.
  - **Ropa**: conjuntos completos (Guardián Cóndor, Volcánico, Rana Dorada, Colibrí Veloz, Profe Probeta, Del Parche, Arriero, Astronauta…) o pieza por pieza, con piel, peinado y color. **SORPRÉNDEME** arma una pinta al azar.
  - **Fondo**: cordillera, Hong Kong o playa; de día, al atardecer o de noche. **SEGÚN EL RELOJ** cambia el cielo con la hora real.
  - **Perfil**: la cara del muñeco, un ícono o una foto tuya, pixelada o normal. Con ícono o foto, el color del marco dice el ánimo.
  - Todo esto se guarda en cada dispositivo: no viaja a la nube.
- **Color de un globo**: los ocho de siempre, 70 tonos más, u **Otro color…** para cualquiera.
- Con teclado: flechas para elegir globo, Enter para abrirlo, `N` para uno nuevo, `P` para personalizar, `R` para las rachas, Esc para cerrar.

## Panel de pruebas (oculto)

Toca **5 veces seguidas la fecha** del marcador, arriba al centro. O escribe en el teclado ↑ ↑ ↓ ↓ ← → ← → B A.

Sirve para adelantar el reloj, ver la altura exacta de cada globo, calibrar los números de las fórmulas, crear 12 globos de prueba, exportar o importar una copia y borrar todo.

## Copia

En el panel de pruebas, **EXPORTAR COPIA** descarga un archivo con todos tus datos e **IMPORTAR COPIA** lo carga. Es la forma de pasar tus globos del computador al celular sin usar la nube, y de tener un respaldo. Las copias viejas (`version: 1`) se siguen pudiendo importar.

---

## Cómo está organizado el código

La app está repartida en varios archivos para que sea fácil encontrar cada cosa. Hay tres lenguajes, cada uno con su lugar:

- **HTML** (`index.html`): qué hay en pantalla y qué archivos se cargan.
- **CSS** (carpeta `css/`): cómo se ven los paneles, botones y textos.
- **JavaScript** (carpeta `js/`): cómo funciona todo. El dibujo de la escena también es JavaScript: se pinta píxel a píxel en un lienzo.

```
globos-app/
├── index.html                ← estructura y lista de archivos, en orden
├── manifest.webmanifest      ← nombre, colores e íconos de la app instalada
├── sw.js                     ← guarda la app en el dispositivo para que abra sin red
├── pruebas.html              ← pruebas automáticas de la mecánica y los datos (doble clic)
├── pruebas/                  ← las pruebas, por tema
├── css/
│   ├── tipografias.css       ← de dónde sale cada tipografía
│   ├── base.css              ← colores, qué tipografía usa cada cosa y botones
│   ├── escena.css            ← lienzo, marcador de arriba, título, barra de abajo
│   ├── paneles.css           ← paneles, formularios, tareas y la pregunta del rescate
│   ├── rachas.css            ← la pantalla de rachas
│   └── personalizar.css      ← el panel de personalizar y la foto de perfil
├── js/
│   │   — Datos y reglas —
│   ├── 01-configuracion.js   ← números de las fórmulas, paleta de globos, textos, opciones de repetición
│   ├── 02-almacenamiento.js  ← la ÚNICA parte que guarda y lee datos (localStorage), con su cola
│   ├── 02b-nube.js           ← la ÚNICA parte que habla con Supabase; aquí van su dirección y su clave pública
│   ├── 02c-sincronizacion.js ← qué se sube, qué se baja, cuándo, y los reintentos
│   ├── 03-estado.js          ← los datos en memoria, el reloj de la app, cargar y copiar
│   ├── 04-mecanica.js        ← el corazón: subida, rescate, racimos (CES), ánimo, bitácora, historia y rebobinado, tareas que se repiten
│   ├── 05-sonido.js          ← pitidos de arcade
│   │   — Escena (el dibujo) —
│   ├── 06-dibujo.js          ← herramientas: colores, letras de píxeles, líneas
│   ├── 07-fondo.js           ← las horas (colores del cielo) y la cordillera: nevado, palmas, guayacanes, suelo
│   ├── 07b-lugares.js        ← los otros lugares: Hong Kong y playa, y la lista de lugares
│   ├── 08-globos.js          ← el globo y su física (viento, rebote, cuerdas)
│   ├── 08b-ropa.js           ← el CATÁLOGO DE ROPA: prendas, conjuntos, pieles y peinados
│   ├── 09-nino.js            ← el muñeco vestido, sus cuatro caras y la foto de perfil
│   ├── 10-palomas.js         ← las palomas nativas y sus gorros
│   ├── 11-escena.js          ← arma la escena en cada cuadro y la anima
│   │   — Interfaz (paneles y botones) —
│   ├── 12-interfaz.js        ← marcador, barra, ventana, avisos, telón
│   ├── 13-paneles.js         ← lo que dice cada panel (globo, formulario, archivo)
│   ├── 14-acciones.js        ← qué hace cada botón, formulario, tecla y toque
│   ├── 14b-personalizar.js   ← el panel PERSONALIZAR
│   ├── 15-pruebas.js         ← el panel de pruebas oculto
│   ├── 15b-cuenta.js         ← el panel CUENTA: iniciar y cerrar sesión, elegir globos, avisos de sincronización
│   ├── 15c-instalar.js       ← el botón INSTALAR, y poner al día la app instalada
│   ├── 16-rachas.js          ← la pantalla de rachas (los días en la mano)
│   ├── 17-arranque.js        ← carga los datos y pone todo a andar (siempre el último)
│   └── vendor/               ← la librería de Supabase (versión fija, no se edita)
├── fuentes/                  ← las tipografías, con su licencia
├── iconos/                   ← los íconos de la app y el programa que los dibuja
├── supabase/                 ← el servidor: tablas y permisos (migrations/) y sus pruebas (pruebas/)
├── docs/                     ← el plan del backend y las guías para encender la nube
└── Guia-Estetica-Gemini/     ← imagen de referencia para la estética
```

### ¿Dónde cambio…?

| Quiero cambiar… | Archivo |
|---|---|
| Cuánto sube un globo descuidado, cuántos días cuesta rescatarlo | `js/01-configuracion.js` (`PARAMETROS_POR_DEFECTO`). También se calibra desde el panel de pruebas. |
| Los colores de los globos | `js/01-configuracion.js` (`PALETA_GLOBOS`, los que se asignan solos, y `PALETA_AMPLIA`, los que se eligen) |
| **Agregar ropa** | `js/08b-ropa.js`: copia un bloque de `ROPA`, cámbiale el id, el nombre y el dibujo, y aparece solo en el panel. Las instrucciones están arriba en ese archivo |
| Agregar un conjunto completo | `js/08b-ropa.js` (`CONJUNTOS`) |
| Agregar un lugar de fondo | `js/07b-lugares.js` (`LUGARES`) |
| Agregar un ícono de perfil | `js/09-nino.js` (`ICONOS_PERFIL`) |
| Las reglas de subida, rescate o racimos | `js/04-mecanica.js` |
| Dónde se guardan los datos en el navegador | `js/02-almacenamiento.js` |
| A qué servidor se conecta | `js/02b-nube.js` (`NUBES`) |
| Un campo nuevo que deba viajar a la nube | `js/02c-sincronizacion.js` (`COLUMNAS`) y una migración nueva en `supabase/migrations/` |
| Los colores del cielo y del paisaje de día, al atardecer y de noche | `js/07-fondo.js` (`HORAS`) |
| Los árboles, las plantas o las montañas | `js/07-fondo.js` |
| Qué tanto rebotan los globos, la fuerza del viento, las cuerdas | `js/08-globos.js` (`FISICA` y `viento`) |
| El cuerpo del muñeco o sus caras | `js/08b-ropa.js` (`CUERPO`) y `js/09-nino.js` (`dibujarNino`) |
| El ícono de la app instalada | `iconos/dibujar.mjs`: cambia las letras y corre `node iconos/dibujar.mjs` |
| Las palomas o los gorros | `js/10-palomas.js` (`PALOMA_CUERPO`, `ESPECIES_PALOMA`, `GORROS`) |
| Qué tan fluida es la animación | `js/11-escena.js` (`CUADROS_POR_SEGUNDO`) |
| Los textos de los paneles | `js/13-paneles.js` |
| Las opciones de "Se repite" de las tareas | `js/01-configuracion.js` (`OPCIONES_REPETICION`) |
| Cómo se repite una tarea (cuándo vuelve, qué pasa al desmarcarla o eliminarla) | `js/04-mecanica.js` ("Tareas que se repiten") |
| La pantalla de rachas: rejilla, racha, resumen | `js/16-rachas.js` (dibujo) y `css/rachas.css` (aspecto) |
| La zona horaria o la hora en que termina un día | `js/03-estado.js` (`zonaHoraria`, `horaDeCorte`). Vale para quien empieza de cero: lo ya guardado manda. |
| Lo que pasa al tocar un botón | `js/14-acciones.js` |
| El aspecto de paneles y botones | `css/` |

### Los dibujos están escritos como texto

El muñeco, su ropa, las palomas y los gorros son cuadrículas de letras. Cada letra es un píxel de un color y el punto (`.`) es transparente. Por ejemplo, un gorro de lana en `js/08b-ropa.js`:

```js
'........WW........',   // W = el pompón
'.......WWWW.......',
'......GGGGGG......',   // G = la lana
```

Para cambiar un dibujo basta con cambiar letras. Todas las filas de un mismo dibujo deben tener el mismo largo, y debajo de cada dibujo está la lista que dice qué color es cada letra.

### Reglas para no romper nada

1. **El orden de los archivos importa.** `index.html` los carga de arriba abajo, y un archivo puede usar lo que definen los de arriba. `17-arranque.js` va siempre al final.
2. **Si creas un archivo nuevo**, agrégalo en `index.html` con una línea `<script src="js/…"></script>` en el lugar que le toca. Con eso también queda guardado para abrir sin red.
3. **Si la app queda en blanco**, abre la consola del navegador (F12, pestaña *Console*). Un error como `X is not defined` casi siempre quiere decir que falta un archivo en `index.html` o que está en un orden equivocado. Con doble clic siempre sale en rojo que no se pudo leer `manifest.webmanifest`: es normal, solo sirve en la dirección publicada.
4. **Son scripts normales, no "módulos".** Así la app funciona con doble clic, sin servidor. No hace falta (ni conviene) cambiarlos a `type="module"`.

### Pruebas

Abre `pruebas.html` con doble clic: arriba dice **TODO BIEN** o cuántas fallaron. No toca tus globos, porque usa un almacenamiento de mentira. Conviene correrlas después de cambiar `js/01` a `js/04` o de agregar ropa, fondos o íconos: avisan si un dibujo quedó mal escrito.

Las del servidor están aparte y necesitan Node: `npm --prefix supabase/pruebas ci` una vez, y después `npm --prefix supabase/pruebas test`. Corren las migraciones y las pruebas de sincronización de la app en un Postgres de prueba, sin Docker y sin tocar tu proyecto. Hay que correrlas después de cambiar `supabase/migrations/` o `js/02c-sincronizacion.js`.

Las de abrir sin red también necesitan Node, pero nada más: `node pruebas/instalable.mjs`. Hay que correrlas después de cambiar `sw.js` o de agregar archivos. En `localhost` la app no se guarda para abrir sin red, para que siempre veas tus cambios; si necesitas probarlo ahí, ábrela con `?instalable` al final de la dirección y, al terminar, quítala en F12 → *Application → Service workers → Unregister*.

Si cambias una regla del juego **a propósito**, van a fallar las de "Vidas completas": comparan con cinco partidas grabadas antes del cambio (`pruebas/02-referencia.js`).

### Dónde quedan tus datos

Los globos, tareas y ajustes **no** se guardan en esta carpeta. Cada globo guarda además su **bitácora** (`diario`): la altura con que terminó cada día, que es lo que dibuja la pantalla de rachas. Los globos que ya existían antes de la bitácora la reconstruyen solos, una vez, repitiendo la mecánica con las tareas guardadas. Se guardan en el navegador, en su `localStorage`, con nombres que empiezan por `globos.v2.`. Lo que decides tú (`globos`, `acciones`, `motivos`, `ajustes`) va aparte de lo que calcula la mecánica (`calculos`, `rescates`) y de lo que es solo de ese aparato (`dispositivo`: sonido, apariencia, foto de perfil y reloj de pruebas). Cada globo guarda también la historia de su configuración (`versiones`), para que editarlo hoy no cambie sus días pasados.

Los datos de antes (`globos.v1.`) se pasan solos la primera vez y quedan intactos como respaldo; **BORRAR TODO** también los borra. Para verlos, abre la app, presiona F12 y entra a *Application → Local storage*. Si subes el código a GitHub, tus datos no van incluidos.

---

## La escena

Inspirada en la imagen de `Guia-Estetica-Gemini/`, con toques colombianos:

- **El paisaje** (el lugar de siempre): la cordillera con un nevado, **palmas de cera del Quindío** (el árbol nacional), un **guayacán amarillo** y un **guayacán rosado (ocobo)** en flor, **frailejones** y **heliconias**. Caen pétalos con el viento, y hay luciérnagas, nubes y estrellas.
- **El niño** (como viene, antes de personalizarlo): moreno, de rasgos indígenas, con pelo negro liso y flequillo. Lleva ropa ancha: buzo amarillo, pantalón azul y tenis rojos, más una **mochila wayuu**.
- **Las palomas**: tres especies nativas, la **torcaza**, la **collareja** y la **tortolita**. Cada una lleva un gorro **rasta** o un gorro con **hoja de marihuana**, y cada globo tiene siempre la misma paloma.
- **La física**: cada globo busca su sitio con un resorte y el viento lo mece, más cuanto más alto está. El **caucho rebota** (oscila un poco antes de quedarse quieto) y el **vidrio no** (llega y se queda), igual que en la mecánica del juego. Las cuerdas son de verdad: cuelgan, se mecen y se tensan, y el globo se inclina hacia donde lo jala su cuerda.

Regla de la casa, que se mantiene: colores planos, sin degradados. El paso entre dos colores se hace con un tramado de píxeles.

## De dónde sale el diseño

El diseño vive en el wiki (`../LLM_Wiki`). Regla: todo cambio de diseño pasa primero por el wiki y después llega aquí.

## Lo que todavía no hace

- No se conecta con Google Tasks. El código deja preparado el lugar (`AlmacenGoogleTasks` en `js/02-almacenamiento.js`), sin construir.
