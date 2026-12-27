# Guía para encender la sincronización completa (fase 3)

El código ya está. Falta actualizar tus dos servidores y publicar la app. No hay que tocar Google ni las claves.

**El orden importa:** primero el servidor de desarrollo, luego el de producción y, enseguida, la app publicada. Entre los dos últimos pasos la app vieja no puede subir cambios. No se pierde nada: quedan en el dispositivo y suben cuando la recargas.

**Antes de empezar:** en la app publicada, panel de pruebas → **EXPORTAR COPIA**. Guarda ese archivo.

---

## 1. Desarrollo

El proyecto enlazado hoy es el de **producción**. Cambia al de desarrollo:

```powershell
npx supabase@3.8.0 link --project-ref dzbqstymukmisgghplgm
```

Mira qué va a hacer, sin cambiar nada:

```powershell
npx supabase@3.8.0 db push --remote --dry-run
```

Debe nombrar solo `20261226235946_sincronizacion_por_campos.sql`. Si es así:

```powershell
npx supabase@3.8.0 db push --remote
```

## 2. Probar en el computador

```powershell
python -m http.server 8642
```

Abre <http://localhost:8642/> en una ventana normal y en una de incógnito, con la sesión iniciada en las dos.

1. Completa una tarea en una. Pasa a la otra: debe aparecer sola, sin recargar.
2. En una, presiona F12 → *Network* → **Offline**. Completa otra tarea y espera unos segundos: aparece un **!** amarillo sobre la nube.
3. Vuelve a poner **No throttling**. El **!** desaparece en menos de 5 minutos, o enseguida con **SINCRONIZAR AHORA**.
4. Mira la otra ventana: la misma tarea y la misma altura.

## 3. Producción

```powershell
npx supabase@3.8.0 link --project-ref gnrztspbmohcxjwicsgr
```

```powershell
npx supabase@3.8.0 db push --remote --dry-run
```

Debe nombrar otra vez solo esa migración:

```powershell
npx supabase@3.8.0 db push --remote
```

## 4. Publicar la app

Lleva los cambios a `main` en GitHub. La página se actualiza en uno o dos minutos. Después **recarga la app en el celular y en el computador**.

**La fase está terminada cuando** pones el celular en modo avión con la app abierta, completas una tarea, vuelve la red y el computador muestra la tarea y la misma altura. Deja la app abierta durante la prueba: abrirla sin red llega en la fase 4.

---

## Si algo falla

| Qué ves | Qué hacer |
|---|---|
| **!** amarillo | No hay red o el servidor no contesta. Se reintenta solo. Si dura días, revisa en Supabase que el proyecto no esté pausado. |
| **!** rojo, "Tu sesión caducó" | Toca la nube e inicia sesión. Lo pendiente se sube después. |
| **!** rojo, "La nube no aceptó los cambios" y nombra `sincronizar` | Falta el `db push` en ese proyecto. |
| **!** rojo con otro mensaje | Cópialo. Tus datos siguen en el dispositivo. |
