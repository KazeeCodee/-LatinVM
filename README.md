# LatinVM · Recorrido y administración

La [web de revisión](https://latinvm-recorrido.vercel.app/) y su [panel](https://latinvm-recorrido.vercel.app/admin/) se publican en el proyecto de Vercel `latinvm-recorrido`. El panel gestiona el tablón de fotos y la lista de trabajos. La cinta de la portada y el [portfolio completo](https://latinvm-recorrido.vercel.app/trabajos/) muestran esa misma lista en el orden publicado. Las fichas internas conservan su descripción y sus créditos.

## Gestión del estudio

La carpeta [studioflow](studioflow/README.md) contiene la copia propia de LatinVM, tomada del commit local `293541410ae1e2b716d0558342001f355f4c5e71` de la rama `master` de StudioFlow. Los cambios para este cliente se hacen en esa carpeta. Tiene dependencias, configuración, sesiones, base y despliegue independientes.

| Acceso local | Función |
| --- | --- |
| [Web](http://127.0.0.1:4173/) | Sitio público y Club de Creadores |
| [Administración de la web](http://127.0.0.1:4173/admin/) | Abre **Sistema → Página web** en la gestión. Exige el perfil activo de superadministración |
| [Gestión](http://127.0.0.1:4173/gestion/) | Abre la aplicación del estudio en `localhost:4174`. El perfil determina si se abre la agenda del personal o el portal de miembros |

Con Node 22, desde esta carpeta, ejecutá una vez `npm ci`, `npm run install:gestion` y `npm run build`. Luego usá `npm run dev` para iniciar ambas aplicaciones o `npm start` para revisar solo la web. Las pruebas son `npm test` y `npm run test:gestion`.

El ingreso usa Supabase Auth y la misma sesión para todas las pantallas del estudio. En `studioflow/.env.local` configurá únicamente el proyecto de LatinVM. Sin configuración se muestra el ingreso local con los campos deshabilitados. Consultá la [guía de gestión](studioflow/README.md) para preparar un entorno nuevo.

La portada y el portfolio leen la publicación de `web_catalog` a través de `/api/catalog`. Solo se devuelven fotos, trabajos y revisión. El servidor comprueba el perfil para cada subida y publicación, guarda imágenes en el bucket público `web-assets` y registra cada publicación en `audit_logs`. Una revisión desactualizada bloquea el guardado para proteger los cambios de otro editor.

### Publicación independiente

1. Desplegá la gestión desde `studioflow/` en un origen HTTPS propio. En ese servicio, `APP_URL` identifica la gestión y `LATINVM_SITE_URL` la web a la que vuelve el usuario.
2. Antes del cambio, compará la revisión publicada con la importada en Supabase. Definí `LATINVM_GESTION_URL` con el origen HTTPS de la gestión al ejecutar `node scripts/package-deployment.mjs`. Ese paso agrega **Ingresar** al menú de todo el sitio y **Acceso de miembros** al Club, redirige `/gestion/` y `/admin/`, y excluye el editor anterior del paquete.
3. El paquete integrado de la web incluye una API de catálogo de solo lectura. El botón **Reservar estudio** conserva su destino actual. Para volver al despliegue anterior, conservá su versión y la base D1. Después de publicar desde la nueva gestión, D1 queda desactualizada.

## Editar la portada

1. Ingresá a la gestión con la cuenta de superadministración. Entrá a **Sistema → Página web** y elegí **Tablón de fotos** o **Trabajos**.
2. Agregá un elemento o tocá **Editar**. Elegí una imagen JPG, PNG o WebP o pegá su dirección HTTPS. La foto del tablón admite un enlace opcional que aparece al ampliarla. Cada trabajo lleva un enlace.
3. Indicá la posición y tocá **Aplicar cambio**. También podés mover las tarjetas con las flechas o arrastrarlas. Las primeras once fotos quedan en el tablón y el resto en **Ver más**.
4. **Publicar cambios** actualiza ambas listas. **Descartar** vuelve a la versión que cargaste. Los cambios pendientes duran hasta que cerrás la pestaña o recargás. Si otro editor publicó antes, recargá y revisá el orden actualizado.

## Mantenimiento de la web independiente

Cuando se omite `LATINVM_GESTION_URL` y no se usa el arranque conjunto, queda disponible la versión anterior con su editor independiente. Los siguientes detalles corresponden a esa versión.

- La única versión activa de las páginas públicas usa `renderTourPage` en `src/home-door.mjs`. Las rutas salen de `src/render.mjs` y la portada de los módulos `src/home-tour-*`. El panel vive en `src/admin/`. Para revisar una pantalla, abrí la ruta del sitio de revisión o una compilación actual.
- Ejecutar `npm ci`, `npm run build`, `npm test` y `npm start` para revisar la web en `http://127.0.0.1:4173/`. El servidor local guarda una copia independiente en `.local-catalog/` o en `LATINVM_LOCAL_DATA`. Para probar el acceso local, asignar a `LATINVM_ADMIN_SECRET` el valor generado por `makeSecret` de `server/auth.mjs` para una contraseña de prueba.
- Después de compilar y probar, ejecutar `node scripts/package-deployment.mjs`. Publicar en Vercel la carpeta que imprime el comando. Incluye `public/`, la función `api/catalog.mjs`, las dependencias y la configuración. Publicar solo `dist/` dejaría el panel sin API. Conservar las variables sensibles de producción `LATINVM_ADMIN_SECRET` y `LATINVM_CATALOG_KEY` fuera del código y de la carpeta de publicación.
- El almacenamiento se llama `latinvm-contenido` en Cloudflare. La función de Pages usa `server/cloudflare/worker.mjs` como `_worker.js`, el enlace `DB` a la base D1 inicializada con `server/cloudflare/schema.sql` y `CATALOG_KEY_HASH` con el SHA-256 hexadecimal de `LATINVM_CATALOG_KEY`. La web original se mantiene como respaldo si falla la lectura. Las publicaciones comparan la revisión para prevenir sobrescrituras. Cada publicación limpia archivos subidos sin referencias tras 30 días sin uso.
