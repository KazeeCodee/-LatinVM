# Formación de LatinVM

[Ingresar al sistema](https://latinvm-gestion.vercel.app/login) con una cuenta de administración o superadministración. El menú **Formación** reúne las cuatro pantallas de gestión. La opción **Ingresar** de la web pública sirve para cualquier rol.

## Preparar un curso

1. En [Cursos](https://latinvm-gestion.vercel.app/admin/formacion/cursos), elegí **Nuevo curso**, completá el nombre y la descripción y guardá. Podés dejar el curso en borrador mientras lo preparás.
2. Abrí **Nueva clase**. Indicá el título, el enlace de un video público u oculto de YouTube que permita insertarlo, la consigna y el orden. La fecha opcional indica desde cuándo se podrá abrir la clase. Se usa la hora de Buenos Aires.
3. Para evaluar, agregá preguntas de **Opción múltiple** o **A desarrollar** y definí los puntos de cada una. En cada pregunta de opción múltiple hay una sola respuesta correcta. Sin preguntas, el estudiante puede marcar la clase como completada.
4. Activá **Publicar clase** y **Publicar curso**. Una clase programada figura en la agenda antes de su apertura. Despublicar el curso oculta el conjunto. Las entregas anteriores se conservan.

## Habilitar una cuenta

En [Estudiantes](https://latinvm-gestion.vercel.app/admin/formacion/estudiantes), usá **Nuevo estudiante**. Cada cuenta tiene un solo rol. Completá los datos, la contraseña inicial, el nombre del plan y su vigencia. Si no indicás un vencimiento, el acceso continúa hasta que lo cambies. El último día está incluido.

En **Cursos incluidos en el plan**, dejá **Todos los cursos publicados** para incluir también los que publiques más adelante, o elegí una selección individual. El equipo entrega los datos de acceso por un canal privado. En la ficha del estudiante podés ver **Cursos elegidos** con la fecha de cada inscripción, modificar el plan o suspender la cuenta.

## Elegir cursos en el aula

1. Con una cuenta de estudiante, entrá en [Explorar cursos](https://latinvm-gestion.vercel.app/estudiante/explorar). Ahí aparecen todos los cursos publicados que incluye tu plan. Podés buscar por curso o tema y abrir **Ver temario** para consultar las clases y las fechas de apertura.
2. Tocá **Inscribirme** en cada curso que te interese. La inscripción es inmediata y se abre el curso. Si una clase tiene fecha de apertura, la vas a poder ver a partir de ese momento.
3. Volvé desde [Mis cursos](https://latinvm-gestion.vercel.app/estudiante/cursos) o **Ir al curso**. En **Inicio** y **Agenda** aparecen las clases de los cursos que elegiste. El progreso cuenta las clases entregadas, incluidas las que esperan corrección.

Si el curso deja de estar publicado o el plan deja de incluirlo, se conservan la inscripción y el avance. Al recuperar el acceso, vuelve a aparecer en **Mis cursos**. Un plan vencido conserva el perfil, el historial y las pasantías confirmadas. Una cuenta suspendida pierde el acceso.

## Corregir y dar otra oportunidad

En [Correcciones](https://latinvm-gestion.vercel.app/admin/formacion/correcciones) aparecen primero las entregas pendientes. Las respuestas de opción múltiple se puntúan al entregar. Si hay respuestas abiertas, cargá sus puntos y, si corresponde, una devolución. **Publicar nota** muestra el total en la clase y en el perfil. No hay un mínimo de aprobación predeterminado.

Cada entrega conserva sus preguntas, respuestas y puntaje máximo. **Habilitar otro intento** guarda la nota anterior en el historial y permite una nueva entrega con el cuestionario vigente.

## Ofrecer una pasantía

En [Pasantías](https://latinvm-gestion.vercel.app/admin/formacion/pasantias), definí la actividad, el cliente si corresponde, el lugar, las tareas, el horario y el cupo. Activá **Abrir inscripciones**. La ficha lista participantes y datos de contacto en orden de inscripción.

Las personas con plan vigente que cubra la fecha de inicio obtienen el lugar al postularse si queda cupo y no se superpone con otra pasantía. La actividad entra en su agenda. Pueden cancelar antes del inicio. Cerrar la convocatoria conserva las plazas confirmadas. Con inscriptos, el horario queda fijo y el cupo no puede bajar por debajo de las inscripciones.

## Instalación

Antes de desplegar la gestión, aplicar las migraciones de Supabase en orden, incluidas `20261224193200_academy.sql` y `20261224233000_course_subscriptions.sql`. La segunda conserva en **Mis cursos** aquellos que ya tengan entregas. Las tablas de formación están en el esquema privado. La aplicación usa la conexión PostgreSQL del servidor. Supabase Auth conserva una única cuenta por correo.

El contenido educativo se carga desde Formación y es independiente de las fichas públicas de cursos. Los videos siguen alojados en YouTube. Usar enlaces propios o con autorización y comprobar que la inserción esté habilitada.

En Vercel, configurar `DATABASE_URL` con el pooler de Supabase en modo sesión (puerto 5432) y `DATABASE_POOL_MAX=1`. Esto permite las consultas concurrentes del controlador Postgres.js. La [guía de conexión de Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres) detalla las limitaciones de la conexión en modo transacción.
