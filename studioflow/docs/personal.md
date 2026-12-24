# Personal en StudioFlow

Ingresá con una cuenta de superadministración y abrí **Sistema → Personal**. Elegí **Nuevo colaborador** para abrir una ficha o **Accesos internos** para administrar operadores, administradores y superadministradores. La gestión de estas cuentas está separada del calendario de jornadas.

Los administradores gestionan su propia cuenta y las de operadores desde **Configuración → Accesos internos**. El enlace anterior de Equipo lleva a la sección correspondiente según el rol.

## Crear una cuenta

1. Elegí **Nuevo colaborador**. Completá nombre, correo de acceso, contraseña inicial y puesto. Podés agregar un teléfono y una descripción.
2. Elegí una configuración y ajustá las casillas necesarias. El puesto describe el trabajo de la persona. Los permisos controlan las pantallas y acciones disponibles.
3. Guardá la ficha. El colaborador entra con su correo y contraseña desde el acceso habitual de StudioFlow.

| Configuración inicial | Acceso |
| --- | --- |
| Solo reservas | Buscar y consultar reservas, incluido el detalle y el historial. |
| Recepción | Lo anterior, más agenda, creación y reprogramación de reservas. |
| Operación | Lo anterior, más cancelaciones, resumen del estudio y gestión de miembros. |
| Acceso total | Todo lo anterior, más espacios, planes, pagos y renovaciones. |

Las nueve funciones son independientes. Por ejemplo, podés permitir reprogramaciones sin permitir cancelaciones. El resumen incluye indicadores del estudio. La gestión de miembros permite altas, cambios de plan y ajustes de cupos. La gestión de pagos habilita la consulta del historial y el registro manual de renovaciones.

Ningún colaborador puede entrar en Personal, Accesos internos o Configuración. La función de administrador también queda fuera de Personal. Las cuentas de colaboradores no se incluyen automáticamente en el envío de notificaciones internas de reservas.

## Mantener una ficha

En **Ficha mensual**, buscá por nombre, correo o puesto. Elegí **Editar ficha** para actualizar contacto, puesto, descripción, permisos, estado o contraseña. El correo de acceso se fija al crear la cuenta. Dejá vacía la nueva contraseña para conservar la actual. Podés suspender o desactivar el acceso y mantener el historial del colaborador.

## Organizar el trabajo

- **Semana del equipo** muestra las jornadas de lunes a domingo. La cifra superior de cada día cuenta a quienes tienen turno programado o trabajo confirmado en la lista visible. Una celda vacía indica que todavía no hay registro.
- **Ficha mensual** muestra el calendario y los totales de una persona. Para abrir anotaciones o corregir una jornada, elegí el día. El botón de eliminación pide confirmación.
- **Registrar días** permite seleccionar un período de hasta 366 días, incluidas ambas fechas. Para programar solo los días hábiles, desmarcá sábado y domingo. Si un período incluye días ya registrados, se cancela toda la operación salvo que autorices el reemplazo.
- Registrá **Programado** para organizar turnos futuros. Al confirmar la asistencia, abrí el día y cambialo a **Trabajado**. También hay descanso, franco, vacaciones, licencia, enfermedad y ausencia. Solo se puede confirmar trabajo o ausencia hasta el día actual de Buenos Aires.
- Cada persona tiene un registro por fecha. La entrada y salida son opcionales y deben corresponder al mismo día. Solo se suman horas de jornadas trabajadas con ambos horarios. Un día trabajado sin horarios cuenta como día y se informa por separado.

## Verificación local

Se probaron altas, cambio de contraseña y permisos, suspensión, reactivación y permisos por enlace directo. Se verificaron dos calendarios independientes, horas, registro por período, reemplazo explícito, edición y eliminación, y vacaciones que cruzan de diciembre a enero. Se comprobó que una segunda pestaña no puede sobrescribir una edición individual más reciente con una ficha desactualizada.

La [migración de Personal](../supabase/migrations/20261224002700_personnel.sql) agrega el rol `collaborator` y dos tablas de uso del servidor con protección por filas. Las consultas de autorización leen los permisos actuales del perfil. La contraseña se administra en Supabase Auth. Los cambios de acceso y jornada generan eventos de auditoría sin incluir contraseñas ni notas de la jornada.
