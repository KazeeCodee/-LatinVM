# Formación de LatinVM

[Ingresar al sistema](https://latinvm-gestion.vercel.app/login) con una cuenta de administración o superadministración. El menú **Formación** reúne las cuatro pantallas de gestión. La opción **Ingresar** de la web pública sirve para cualquier rol.

## Preparar un curso

1. En [Cursos](https://latinvm-gestion.vercel.app/admin/formacion/cursos), elegí **Nuevo curso**, completá el nombre y la descripción y guardá. Podés dejar el curso en borrador mientras lo preparás.
2. Abrí **Nueva clase**. Indicá el título, el enlace de un video público u oculto de YouTube que permita insertarlo, la consigna y el orden. La fecha opcional indica desde cuándo se podrá abrir la clase. Se usa la hora de Buenos Aires.
3. Para evaluar, agregá preguntas de **Opción múltiple** o **A desarrollar** y definí los puntos de cada una. En cada pregunta de opción múltiple hay una sola respuesta correcta. Sin preguntas, el estudiante puede marcar la clase como completada.
4. Activá **Publicar clase** y **Publicar curso**. Una clase programada figura en la agenda antes de su apertura. Despublicar el curso oculta el conjunto. Las entregas anteriores se conservan.

## Habilitar una cuenta

En [Estudiantes](https://latinvm-gestion.vercel.app/admin/formacion/estudiantes), usá **Nuevo estudiante**. Cada cuenta tiene un solo rol. Completá los datos, la contraseña inicial, el nombre del plan y su vigencia. Si no indicás un vencimiento, el acceso continúa hasta que lo cambies. El último día está incluido.

Elegí entre todos los cursos publicados, también los futuros, y una selección individual. El equipo entrega los datos de acceso por un canal privado. Se pueden actualizar las asignaciones, extender el plan o suspender la cuenta desde la ficha del estudiante.

El [aula](https://latinvm-gestion.vercel.app/estudiante) incluye **Inicio**, **Mis cursos**, **Agenda**, **Pasantías** y **Mi perfil**. El progreso cuenta las clases entregadas, incluidas las que esperan corrección. Un plan vencido conserva el perfil, el historial y las pasantías confirmadas. Una cuenta suspendida pierde el acceso.

## Corregir y dar otra oportunidad

En [Correcciones](https://latinvm-gestion.vercel.app/admin/formacion/correcciones) aparecen primero las entregas pendientes. Las respuestas de opción múltiple se puntúan al entregar. Si hay respuestas abiertas, cargá sus puntos y, si corresponde, una devolución. **Publicar nota** muestra el total en la clase y en el perfil. No hay un mínimo de aprobación predeterminado.

Cada entrega conserva sus preguntas, respuestas y puntaje máximo. **Habilitar otro intento** guarda la nota anterior en el historial y permite una nueva entrega con el cuestionario vigente.

## Ofrecer una pasantía

En [Pasantías](https://latinvm-gestion.vercel.app/admin/formacion/pasantias), definí la actividad, el cliente si corresponde, el lugar, las tareas, el horario y el cupo. Activá **Abrir inscripciones**. La ficha lista participantes y datos de contacto en orden de inscripción.

Las personas con plan vigente que cubra la fecha de inicio obtienen el lugar al postularse si queda cupo y no se superpone con otra pasantía. La actividad entra en su agenda. Pueden cancelar antes del inicio. Cerrar la convocatoria conserva las plazas confirmadas. Con inscriptos, el horario queda fijo y el cupo no puede bajar por debajo de las inscripciones.

## Instalación

Aplicar la migración `20261224193200_academy.sql` después de las migraciones anteriores en Supabase antes de desplegar la gestión. Las siete tablas de formación están en el esquema privado. La aplicación usa la conexión PostgreSQL del servidor. Supabase Auth conserva una única cuenta por correo.

El contenido educativo se carga desde Formación y es independiente de las fichas públicas de cursos. Los videos siguen alojados en YouTube. Usar enlaces propios o con autorización y comprobar que la inserción esté habilitada.

En Vercel, configurar `DATABASE_URL` con el pooler de Supabase en modo sesión (puerto 5432) y `DATABASE_POOL_MAX=1`. Esto permite las consultas concurrentes del controlador Postgres.js. La [guía de conexión de Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres) detalla las limitaciones de la conexión en modo transacción.
