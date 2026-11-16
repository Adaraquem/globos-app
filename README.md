# GLOBOS

Una app donde cada ámbito de tu vida es un globo. Si lo descuidas, se eleva; bajarlo cuesta días de constancia y una paloma.

Todo está en un solo archivo: `index.html`.

## Cómo abrirla

Doble clic en `index.html`. Se abre en el navegador y funciona. No hay que instalar nada.

Los datos se guardan en ese navegador. Si la abres en otro navegador o en otro dispositivo, empieza vacía (ver "Copia" más abajo).

## Cómo se usa

- **+ NUEVO GLOBO** crea un globo. Basta con el nombre.
- **Tocar un globo** lo abre: primero sus tareas, luego su estado y su historial.
- **Completar una tarea** es lo único que cuenta como atender un globo. Abrirlo no cuenta.
- **Un racimo** (globo con hijos) se abre como una pantalla propia. `< VOLVER` regresa.
- Con teclado: flechas para elegir globo, Enter para abrirlo, `N` para uno nuevo, Esc para cerrar.

## Panel de pruebas (oculto)

Toca **5 veces seguidas la fecha** del marcador, arriba al centro. O escribe en el teclado ↑ ↑ ↓ ↓ ← → ← → B A.

Sirve para adelantar el reloj, ver la altura exacta de cada globo, calibrar los números de las fórmulas, crear 12 globos de prueba, exportar o importar una copia y borrar todo.

## Copia

En el panel de pruebas, **EXPORTAR COPIA** descarga un archivo con todos tus datos e **IMPORTAR COPIA** lo carga. Es la forma de pasar tus globos del computador al celular mientras no exista la sincronización.

## De dónde sale el diseño

El diseño vive en el wiki (`../LLM_Wiki`). Regla: todo cambio de diseño pasa primero por el wiki y después llega aquí.

## Lo que todavía no hace

- No se conecta con Google Tasks. El código deja preparado el lugar (`AlmacenGoogleTasks`), sin construir.
- No sincroniza entre dispositivos.
