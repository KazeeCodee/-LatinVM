# LatinVM · Gestión del estudio

La [guía de grabaciones](docs/grabaciones.md) explica cómo entregar la carpeta de Drive de una sesión, controlar su vencimiento y gestionar la recuperación con pago.

La [guía de Formación](docs/formacion.md) explica cómo habilitar estudiantes, publicar clases y cuestionarios, corregir entregas y gestionar pasantías.

Esta copia de StudioFlow se mantiene dentro del [proyecto web de LatinVM](../README.md). Usá credenciales, usuarios, almacenamiento y base de datos propios de LatinVM. Los comandos de esta guía se ejecutan desde `studioflow/`. Los archivos de `.github/workflows/` se conservan como referencia de la aplicación original y no se ejecutan desde esta subcarpeta.

La aplicación tiene tres áreas de acceso.

- panel administrativo para staff
- portal de autogestión para miembros
- aula virtual para estudiantes

StudioFlow cubre reservas sin solapamientos, control de horas, planes, renovaciones manuales, alertas operativas, espacios y [gestión de personal, permisos y jornadas](docs/personal.md).

### Horas de los planes

En **Planes** se define el saldo de horas que recibe el miembro al activar o renovar cada ciclo. En **Espacios**, el campo **Horas del plan por hora reservada** indica cuántas horas se descuentan por cada hora de uso. El valor inicial es 1. Si el espacio consume 2 y el turno dura 3 horas, se descuentan 6 horas del plan y se ocupan 3 horas de agenda.

La reserva guarda el consumo original. La cancelación dentro del plazo reintegra ese consumo al ciclo vigente. Al reprogramar se usa la tarifa actual del espacio y se devuelve el consumo anterior si corresponde. Los campos internos `quota_*` y `hourly_quota_cost` conservan sus nombres y valores en PostgreSQL. La capacidad de personas y las vacantes de pasantías se administran por separado.

## Stack

- Next.js 16 App Router
- React 19
- Supabase Auth + Postgres + Storage
- Drizzle ORM
- Tailwind CSS
- Vitest + Testing Library
- Playwright

## Requisitos

- Node.js 22.x
- npm 10+
- un proyecto de Supabase
- base Postgres accesible desde `DATABASE_URL`

## Variables de entorno

Copiá `.env.example` a `.env.local` y completá:

```bash
cp .env.example .env.local
```

Variables mínimas:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `DATABASE_URL`

En `NEXT_PUBLIC_SUPABASE_ANON_KEY` se admite una clave publicable del proyecto. El inicio de sesión, la agenda y la edición web pueden funcionar en desarrollo con esa clave y la conexión SQL. Para administrar cuentas y archivos de espacios configurá también `SUPABASE_SERVICE_ROLE_KEY` con una clave secreta de servidor. Esta última es obligatoria en producción.

Variables operativas:

- `APP_URL`
- `LATINVM_SITE_URL` para volver desde el ingreso al sitio público de LatinVM
- `CSP_REPORT_ONLY` (`true` en staging durante el ajuste de la política; `false` en producción)
- `CRON_SECRET`
- `RATE_LIMIT_STORE=postgres` usa contadores compartidos en Supabase con la migración `20261224184100_rate_limits.sql`. Si se omite en producción, se requiere `REDIS_URL`.
- `DATABASE_POOL_MAX`
- `SUPABASE_DB_CA_BASE64` para verificar el certificado de PostgreSQL con la CA de Supabase. Usá el contenido PEM codificado en Base64.
- `EMAIL_TRANSPORT_MODE` (obligatorio en producción)
- `EMAIL_FROM`
- `RESEND_API_KEY`
- `USE_NEXT_RSPACK`

Recomendaciones:

- en desarrollo/E2E dejá `DATABASE_POOL_MAX=1` para evitar agotar conexiones en bases chicas
- `USE_NEXT_RSPACK=false` mantiene el camino estable por defecto; activalo solo si querés probar el bundler experimental

## Instalación

```bash
npm ci
```

### Aplicación local con Supabase alojado

Con las credenciales de LatinVM en `.env.local`, ejecutá `npm run dev:local` y abrí [Gestión](http://localhost:4174). El proceso escucha únicamente en esta máquina. Verifica que la URL de Auth y la conexión directa o del pooler correspondan al mismo proyecto. Para recuperar contraseñas, el proyecto debe aceptar la URL de retorno local.

Para revisar solo la pantalla de ingreso, dejá la copia sin `.env.local` y ejecutá `npm run dev` desde la carpeta superior. Si la configuración está incompleta, el servidor avisa antes de arrancar.

Si la red local carece de salida IPv6, copiá la URI de **Session pooler** de ese proyecto desde Supabase Connect. Usa el puerto 5432 y el usuario `postgres.<ref>`. Agregá `sslmode=verify-full` a la URI y configurá `SUPABASE_DB_CA_BASE64` con la CA descargada desde los ajustes de la base. Reiniciá la aplicación después de cambiar el entorno.

**Los cambios que hagas afectan la base real.** El arranque no crea registros, usuarios ni tablas. La pantalla de ingreso comprueba Auth y el acceso a la tabla de perfiles sin obtener filas. El correo de la aplicación queda en modo de registro. Supabase Auth gestiona por separado los correos de recuperación.

En este modo, si omitís `REDIS_URL`, los contadores de intentos se mantienen en el proceso y se reinician al cerrarlo. Si configurás Redis, las solicitudes de acceso siguen bloqueándose cuando Redis no responde. La conexión a PostgreSQL y la autenticación siempre usan Supabase.

Para cambiar de proyecto, actualizá las claves y ambas URL y reiniciá el servidor. Usá `/api/health/live` para comprobar el servidor y `/api/health/ready` para verificar el acceso a PostgreSQL. Nunca ejecutes las pruebas de integración o E2E contra la base de producción.

## Base de datos y storage

Este repo ya incluye migraciones en [`supabase/migrations`](supabase/migrations).

Aplicalas en orden sobre tu proyecto de Supabase:

1. `0000_polite_supreme_intelligence.sql`
2. `0001_faulty_dakota_north.sql`
3. `0004_spaces_gallery_and_videos.sql`
4. `0005_multiple_space_availability_ranges.sql`
5. `0006_renewal_payment_evidence.sql`
6. `20260401140802_production_security_hardening.sql`
7. `20260401150631_space_images_storage_bucket.sql`
8. `20260713035853_booking_integrity_and_storage_hardening.sql`
9. `20261223134940_protect_server_managed_data.sql`
10. `20261224002700_personnel.sql`
11. `20261224172757_latinvm_web_catalog.sql`
12. `20261224175519_web_image_super_admin.sql`

En una instalación nueva, después de aplicar la última migración y antes de activar el editor, ejecutá `node --env-file=.env.local scripts/import-website.mjs` con la URL de la publicación anterior en `LATINVM_SITE_URL`. El comando copia los dos listados y su revisión. Se detiene si ya existe una publicación o si hay imágenes que deban trasladarse del almacenamiento anterior. En LatinVM la importación inicial ya está hecha.

En una base existente compará el historial con los archivos del repo y aplicá sólo las versiones pendientes. Revisá [la guía de migración](docs/runbooks/supabase-production.md) antes de promover. El último cambio exige un único plan activo por miembro y reserva las escrituras a la conexión del servidor. La aplicación usa Supabase Auth para iniciar sesión y PostgreSQL para operar los datos.

- El bucket `uploads` acepta solamente JPG/JPEG, PNG, GIF y WebP de hasta 5 MB.
- Antes de endurecer un bucket existente, listá y exportá cualquier SVG. Las copias de la base de datos no restauran objetos eliminados de Storage.

Si usás Supabase CLI o un pipeline propio, podés ejecutar esas migraciones con tu flujo habitual. Si no, podés correrlas desde el SQL Editor de Supabase.

Runbooks operativos antes de tocar staging o producción:

- [Supabase: preparación de producción](docs/runbooks/supabase-production.md)
- [Backup, restore y rotación](docs/runbooks/backup-restore.md)

## Bootstrap del primer admin

Para crear la primera cuenta interna necesitás un usuario inicial. Después, superadministración gestiona los accesos desde **Personal → Accesos internos** y administración gestiona operadores desde **Configuración → Accesos internos**. Consultá la [guía de la agenda y la interfaz](docs/revision-interfaz.md).

Ejecutalo directamente con Node:

```bash
node scripts/bootstrap-admin.mjs --email admin@example.com --password "$ADMIN_INITIAL_PASSWORD" --name "Admin Inicial"
```

Opcionales:

- `--role super_admin|admin|operator`
- `--phone "+54 11 ..."`

El script:

- crea o actualiza el usuario en Supabase Auth
- asegura el `profile` interno en la tabla `profiles`
- deja el estado en `active`

Después podés entrar por [http://localhost:4174/login](http://localhost:4174/login).

## Desarrollo

Usá `npm run dev:local` para abrir solo la gestión en el puerto 4174. El comando base `npm run dev` de esta carpeta se conserva para Next.js y las pruebas automatizadas.

## Deploy en Railway

El repo incluye configuracion como codigo para dos servicios Railway:

- `railway.toml`: servicio web persistente, healthcheck `/api/health/ready` y timeout de 300 segundos
- `railway.cron.toml`: cron diario `0 12 * * *` UTC que ejecuta `scripts/run-notifications-cron.mjs` y termina
- `nixpacks.toml`: compatibilidad con deployments existentes; los servicios nuevos usan Railpack
- `.nvmrc` y `package.json` fijan Node 22
- el build standalone copia `public` y `.next/static` dentro de `.next/standalone`

En Railway, el servicio web usa el archivo por defecto `/railway.toml`. El servicio cron debe apuntar su Config File Path a `/railway.cron.toml`. Mantené una sola replica web para el primer release y no asignes un dominio publico al servicio cron.

Variables mínimas de Railway para el servicio web:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `DATABASE_URL`
- `APP_URL`
- `CRON_SECRET`
- `RATE_LIMIT_STORE=postgres` o `REDIS_URL` para el inicio de sesión y la recuperación de contraseñas
- `EMAIL_TRANSPORT_MODE`

Variables recomendadas:

- `DATABASE_POOL_MAX=5` como punto de partida; validalo contra el limite de conexiones del proyecto Supabase
- `EMAIL_FROM` y `RESEND_API_KEY` si usás Resend
- `USE_NEXT_RSPACK=false`

Para el runtime web, copiá desde Supabase el connection string de **Shared Pooler / Session mode** (puerto `5432`) y exigí SSL. La forma esperada es:

```text
postgresql://postgres.<project-ref>:<password>@aws-<region>.pooler.supabase.com:5432/postgres?sslmode=require
```

Usá una conexion directa separada para migraciones. Nunca guardes ninguno de esos valores en Git.

Checklist del dashboard antes de verificar staging:

- web: una replica, Config File Path `/railway.toml`, variables completas y dominio HTTPS
- cron: Config File Path `/railway.cron.toml`, mismo `APP_URL`/`CRON_SECRET` que el web y sin dominio publico
- confirmar que una ejecucion manual del cron termina y deja un resumen JSON
- conservar `vercel.json` hasta demostrar paridad en Railway staging; recien entonces eliminarlo

## Checks de calidad

```bash
npm run lint
npm test
npm run test:e2e
npm run build
```

### E2E aislado contra staging

Los E2E con mutaciones no leen `.env.local` y nunca deben apuntar a produccion:

```bash
cp .env.e2e.example .env.e2e.local
```

Completá las credenciales del proyecto **staging**, indicá el project ref real de produccion solamente como guarda y cambiá `E2E_ALLOW_MUTATIONS=true` justo antes de una corrida intencional. El loader exige que la URL de Supabase y `DATABASE_URL` pertenezcan al ref staging esperado y aborta si detecta el ref de produccion.

```bash
npm run test:e2e
```

Cada spec limpia sus usuarios/registros en `finally` y cierra su cliente SQL. Si falta `.env.e2e.local`, el opt-in o una referencia no coincide, Playwright aborta antes de iniciar el servidor.

### CI y gates de release

La prueba `browser` arranca un Supabase temporal y Redis en el runner de GitHub. El modo `local-ci` valida que todos los destinos sean locales y que el envío de correo esté desactivado. La prueba contra staging conserva sus propias credenciales y validaciones.

El workflow `CI` ejecuta con Node 22: instalacion reproducible, auditoria de dependencias de produccion, lint, unitarios, integracion sobre Supabase local, cobertura y build. El baseline medido el 2026-07-14 es:

| Metrica | Baseline / umbral |
| --- | ---: |
| Statements | 56.61% |
| Branches | 51.64% |
| Functions | 61.41% |
| Lines | 56.48% |

Los umbrales no deben reducirse. `Staging E2E` usa el GitHub Environment `staging`, secretos exclusivos de staging y una concurrency group unica para impedir dos suites mutando el mismo proyecto a la vez.

Configura un ruleset para `master` con pull request obligatorio, al menos una aprobacion, conversaciones resueltas, branch actualizado, bloqueo de force-push/delete y estos status checks requeridos:

- `CI / quality`
- `CI / database`
- `CI / browser`
- `CI / browser`
- `Staging E2E / e2e`

No permitas pushes directos. Railway production debe mantener autodeploy deshabilitado y promocion manual hasta registrar dos releases exitosos con todos los gates.

## Notificaciones

Por defecto el sistema no envía correos reales:

- `EMAIL_TRANSPORT_MODE=log` registra los envíos en consola y en la tabla `notification_deliveries`

Para usar Resend:

- `EMAIL_TRANSPORT_MODE=resend`
- `EMAIL_FROM=StudioFlow <no-reply@tu-dominio.com>`
- `RESEND_API_KEY=...`

El cron está expuesto en `GET /api/cron/notifications` y requiere:

- header `Authorization: Bearer <CRON_SECRET>`

## Conciliación de renovaciones

El panel `/admin/renewals` funciona como una cola operativa única:

- `Pendientes` incluye planes vencidos y próximos dentro de la ventana configurada.
- `Todos los planes` permite consultar renovaciones anticipadas fuera de esa ventana.
- `Historial` muestra eventos reales con operador, fechas, horas y evidencia de pago.

Para confirmar una renovación el administrador debe registrar importe en ARS, método,
fecha de pago y verificación explícita. Transferencias y tarjetas también requieren una
referencia externa. La operación bloquea el plan, valida su vencimiento esperado y guarda
la evidencia junto con la auditoría antes de reiniciar las horas.

Si el correo de confirmación falla, la renovación permanece aplicada y la interfaz informa
el fallo para que el equipo pueda contactar al miembro o reintentar la notificación. Una
corrección posterior debe realizarse desde el flujo administrativo correspondiente; no se
deben editar manualmente `member_plans` o `renewals` sin dejar un registro de auditoría.

## Flujos principales cubiertos

- alta de miembro desde admin
- reserva de espacio desde portal miembro
- cancelación con reintegro según política
- conciliación de pago y renovación manual desde una cola administrativa
- gestión de planes, espacios y usuarios internos

## Estado actual de release

Antes de considerar una primera versión lista, verificá como mínimo:

- `npm run lint`
- `npm test`
- `npm run test:e2e`
- `npm run build`

Si vas a desplegarla, además confirmá:

- migraciones aplicadas
- bucket `uploads` creado
- primer admin bootstrappeado
- `APP_URL` y `CRON_SECRET` configurados
- proveedor de correo listo si querés notificaciones reales
