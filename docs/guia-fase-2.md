# Guía para encender la nube (fase 2)

El código ya está. Falta lo que solo puedes hacer tú, porque necesita tus cuentas: crear el servidor, permitir el inicio de sesión con Google y publicar la app para abrirla en el celular.

Hasta que termines el paso 5 la app funciona como siempre, solo en este navegador. Los nombres de los botones de Supabase, Google y GitHub cambian de vez en cuando: si uno no aparece igual, busca el parecido.

**Antes de empezar:** en la app, panel de pruebas → **EXPORTAR COPIA**. Guarda ese archivo.

---

## 1. Crear el proyecto de Supabase

1. Entra a [supabase.com](https://supabase.com) e inicia sesión con GitHub.
2. **New project**. Nombre: `globos-desarrollo`. Región: este de EE. UU. (*East US*). Plan gratuito.
3. Genera la contraseña de la base de datos y guárdala en tu gestor de contraseñas. No va en ningún archivo.
4. Si pregunta por la Data API: déjala **encendida**, y apaga la opción de publicar automáticamente las tablas nuevas. El esquema ya da los permisos justos.

Empieza con este proyecto para probar. El de tus datos de verdad (`globos-produccion`) se crea igual en el paso 6.

## 2. Crear las tablas

En una terminal, desde la carpeta del repositorio. El primer comando abre el navegador para autorizar la herramienta:

```powershell
npx supabase@3.8.0 login
```

El identificador del proyecto son las 20 letras de su dirección (`https://supabase.com/dashboard/project/ESTAS-LETRAS`):

```powershell
npx supabase@3.8.0 link --project-ref ESTAS-LETRAS
```

Primero mira qué va a hacer, sin cambiar nada:

```powershell
npx supabase@3.8.0 db push --remote --dry-run
```

Debe nombrar solo `20261226183904_esquema_inicial.sql`. Si es así:

```powershell
npx supabase@3.8.0 db push --remote
```

## 3. Permitir tu cuenta

En Supabase, **SQL Editor**, con el correo de Google que vas a usar, **en minúsculas**:

```sql
insert into privado.cuentas_permitidas (correo) values ('tu-correo@gmail.com');
```

Quien no esté en esa lista no puede leer ni guardar nada, aunque logre iniciar sesión. Tu correo queda solo en la base de datos, no en el repositorio.

## 4. Iniciar sesión con Google

**En Google Cloud** ([console.cloud.google.com](https://console.cloud.google.com)):

1. Crea un proyecto, `globos`.
2. En **Google Auth Platform**, configura la app: nombre `GLOBOS`, tipo de público **External**. En **Audience**, agrega tu correo como usuario de prueba.
3. En **Data Access**, deja solo `openid`, `userinfo.email` y `userinfo.profile`.
4. En **Clients**, crea uno de tipo **Web application**:
   - *Authorized JavaScript origins*: `http://localhost:8642`
   - *Authorized redirect URIs*: la dirección que muestra Supabase en **Authentication → Providers → Google** (termina en `/auth/v1/callback`).

**En Supabase**, sección **Authentication**:

5. **Providers → Google**: enciéndelo y pega el *Client ID* y el *Client Secret*. El secreto va solo ahí.
6. **Providers → Email**: apágalo. Solo se entra con Google.
7. **URL Configuration**: *Site URL* `http://localhost:8642/`, y en *Redirect URLs* agrega `http://localhost:8642/**`.

## 5. Conectar la app y probar

1. En Supabase, botón **Connect**: copia la dirección del proyecto y la clave **publishable** (`sb_publishable_…`).
2. Pégalas en `js/02b-nube.js`, en `desarrollo`. Esa clave es pública. La que empieza por `sb_secret_` **nunca** va en la app.
3. Levanta la app en `localhost`. Con doble clic no hay nube:

```powershell
python -m http.server 8642
```

4. Abre <http://localhost:8642/>. Arriba aparece una nube: tócala e inicia sesión.
5. Elige qué hacer con los globos de ese navegador.
6. Para simular el otro dispositivo, abre la misma dirección en una ventana de incógnito e inicia sesión: deben aparecer los mismos globos.
7. Cuando funcione, en Supabase **Authentication → Sign In / Providers**, apaga **Allow new users to sign up**. Tu cuenta ya existe; así nadie más puede crear una.

## 6. Publicarla para el celular

El celular no puede abrir el `localhost` del computador: la app tiene que estar publicada.

> **Decide antes (PB-91).** GitHub Pages gratis exige que el repositorio sea **público**. Tus globos no están ahí, pero sí quedarían a la vista el código, la carpeta `docs/`, la imagen de `Guia-Estetica-Gemini/` y **el correo con que están firmados los commits**. Si no quieres mostrar ese correo, hay que cambiarlo en la historia *antes* de subirlo.

1. Repite los pasos 1 a 3 con un proyecto `globos-produccion`. Al hacer `link` con el nuevo, los comandos siguientes van a ese.
2. En el cliente de Google, agrega el origen `https://TU-USUARIO.github.io` y la dirección `/auth/v1/callback` del proyecto nuevo. Repite los pasos 5 a 7 de la sección 4 en él, con `https://TU-USUARIO.github.io/globos-app/` como *Site URL* y `https://TU-USUARIO.github.io/globos-app/**` en *Redirect URLs*.
3. Pega su dirección y su clave pública en `produccion`, en `js/02b-nube.js`, y guarda el cambio en un commit.
4. Crea el repositorio `globos-app` en GitHub y súbelo.
5. En GitHub, **Settings → Pages**: *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
6. Abre la dirección publicada en el computador e inicia sesión. Ese sitio empieza vacío, porque cada dirección guarda lo suyo: con la sesión **cerrada**, usa **IMPORTAR COPIA** con el archivo del principio, luego inicia sesión y elige **SUBIR MIS GLOBOS**.
7. Ábrela en el celular e inicia sesión.

**La fase está terminada cuando** creas un globo en el computador, recargas en el celular y aparece.

---

## Si algo falla

| Qué ves | Qué revisar |
|---|---|
| No aparece la nube | Faltan la dirección o la clave en `js/02b-nube.js`, o abriste la app con doble clic. |
| "Esta cuenta no está en la lista" | El correo del paso 3: en minúsculas y en el mismo proyecto. |
| Google dice `redirect_uri_mismatch` | La dirección `/auth/v1/callback` del cliente de Google no es la de ese proyecto de Supabase. |
| Vuelves de Google a otra página | Falta la dirección en *Redirect URLs*. |
| "La nube no aceptó los cambios" | Copia el mensaje: dice qué fila no cumplió una regla. Tus datos siguen en el dispositivo. |
| Nada se sincroniza tras días sin uso | El plan gratuito pausa los proyectos inactivos: reactívalo en su panel. |

## Cambiar las tablas más adelante

Nunca edites una migración que ya subiste. Crea otra, escribe el cambio, pruébalo y repite el `db push`:

```powershell
npx supabase@3.8.0 migration new nombre_del_cambio
```

Las pruebas del servidor corren en un Postgres dentro de Node, sin Docker y sin tocar tu proyecto:

```powershell
npm --prefix supabase/pruebas ci
```

```powershell
npm --prefix supabase/pruebas test
```
