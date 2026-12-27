# Guía para instalar la app (fase 4)

El código ya está. Falta publicarlo e instalar la app en tus dispositivos. No hay que tocar las tablas, ni Google, ni las claves.

**Antes de empezar:** en la app publicada, panel de pruebas → **EXPORTAR COPIA**. Guarda ese archivo.

---

## 0. Cerrar el registro en producción

Es el paso 4.7 de la [guía de la fase 2](guia-fase-2.md): en desarrollo está hecho y en producción no. En Supabase, proyecto `globos-produccion`, **Authentication → Sign In / Providers**, apaga **Allow new users to sign up**. Tu cuenta ya existe y sigue entrando igual.

Quien no esté en tu lista ya no puede leer ni guardar nada; esto evita además que se creen cuentas.

## 1. Publicar

Lleva los cambios a `main` en GitHub. La página se actualiza en uno o dos minutos, y algún archivo puede tardar hasta 10. Después recarga la app en cada dispositivo.

## 2. Instalar en el computador

1. Abre <https://adaraquem.github.io/globos-app/> en Chrome o Edge.
2. Toca la nube (arriba a la derecha) → **INSTALAR**. Si no tienes globos, el botón también está en la pantalla de título.
3. Queda con su ícono y en su propia ventana. Tus globos y tu sesión ya están ahí: usa los mismos datos que ese navegador.

## 3. Instalar en el celular

**Android, con Chrome:** igual que en el computador. Si no sale el botón, menú **⋮** → *Instalar app* o *Agregar a la pantalla principal*.

**iPhone:** Apple no deja instalar desde un botón. El botón **INSTALAR** muestra estos pasos:

1. Abre la dirección en Safari.
2. Toca **Compartir** (el cuadro con una flecha hacia arriba; puede estar dentro del botón **…**).
3. Elige **Agregar a Inicio**.
4. Abre la app desde su ícono e **inicia sesión ahí**. En iPhone la app instalada no comparte los datos con Safari: empieza vacía y trae tus globos de la nube.

## 4. Probar sin red

En cada dispositivo:

1. Abre la app desde su ícono, con red, y déjala abierta medio minuto. Así alcanza a guardarse.
2. Ciérrala del todo. Pon el celular en modo avión, o apaga el wifi del computador.
3. Ábrela desde su ícono: deben estar tus globos, con las mismas letras de siempre. Sobre la nube sale un **!** amarillo.
4. Completa una tarea. Vuelve a poner la red: el **!** desaparece y la tarea llega al otro dispositivo.

En el celular, fíjate además en que el teclado no tape el campo cuando escribes una tarea. Es lo único de la pantalla que no se pudo comprobar en el computador.

**La fase está terminada cuando** la app está instalada en el celular y en el computador, abre desde su ícono también sin red y tiene la sesión iniciada.

---

## Cómo se actualiza de ahora en adelante

La app abre siempre desde lo que tiene guardado, y por detrás revisa si publicaste algo nuevo. Si lo hay, lo guarda completo y lo usa **la próxima vez** que la abras o vuelvas a ella. No hay que reinstalar ni cambiar ningún número de versión.

Para verlo enseguida después de publicar: abre la app, espera unos segundos, ciérrala y vuelve a abrirla.

## Si algo falla

| Qué ves | Qué hacer |
|---|---|
| No sale **INSTALAR** | Ya está instalada en ese navegador, o es Firefox. En Chrome y Edge también se puede desde el menú del navegador. |
| Sin red no abre | No alcanzó a guardarse. Ábrela con red, espera medio minuto y prueba otra vez. |
| Sigue saliendo la versión anterior | Ábrela y ciérrala dos veces, con red. Si acabas de publicar, espera 10 minutos. |
| En iPhone, el inicio de sesión se queda en Safari o vuelve a la pantalla vacía | No lo pude probar en un iPhone. Copia lo que ves: hay que ajustarlo. |
| La app instalada no arranca | Con red, ábrela y espera medio minuto: se repara sola si publicaste el arreglo. **No borres los datos del sitio** mientras haya un **!** sobre la nube: ahí están los cambios sin subir. |
