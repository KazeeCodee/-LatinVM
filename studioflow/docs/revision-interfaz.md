# Revisión de interfaz de StudioFlow

## Agenda y Personal

Agenda abre en el mes actual del estudio. Comparte con Personal la grilla mensual, la semana de lunes a domingo, el indicador de hoy y la navegación con flechas del teclado. Cada sección define el contenido del día y la acción al seleccionarlo.

- **Mes** muestra la actividad por día. En un panel ancho se ven los primeros dos horarios y la cantidad restante. En un panel angosto se ven la cantidad total y los indicadores de estado.
- **Semana** permite saltar a una fecha y recorrer los movimientos agrupados por día.
- **Día** muestra las horas, el espacio, el miembro y el estado. Al abrir una reserva se accede a su ficha. Un bloqueo indica su motivo y no se puede abrir como reserva.
- **Lista** agrupa por fecha los movimientos de todo el mes visible.

Todos los horarios corresponden a Buenos Aires. Si un bloqueo atraviesa la medianoche, se ve en cada día afectado y se cuenta una sola vez en el resumen del período. Si termina a las 00:00, el día siguiente queda libre.

Los filtros de miembro y estado se aplican a las reservas. Los bloqueos operativos siguen visibles y se filtran por espacio. Limpiar los filtros conserva la fecha y la vista. La agenda reutiliza los datos del período cargado y pide otro intervalo al servidor cuando hace falta.

Con permiso para crear reservas, **Nueva reserva** lleva el miembro y el espacio filtrados al formulario. Desde la vista Día también lleva la fecha, con un horario inicial editable de 09:00 a 10:00. El sistema valida la disponibilidad y el saldo de horas al confirmar.

## Gestión de cuentas

Se retiró Equipo del menú. [Personal](personal.md) reúne las fichas de colaboradores, las jornadas y el acceso a cuentas internas. El enlace anterior redirige según el rol. Los permisos de las cuentas existentes se conservan.

## Comprobación local

Se usó Chromium con la aplicación local y datos temporales en Supabase. Se revisaron 30 recorridos a 320, 768 y 1366 píxeles de ancho. El recuento incluye variantes de una pantalla y la redirección anterior.

| Área | Recorridos revisados |
| --- | --- |
| Gestión, 19 | Resumen, Agenda, Personal, listado, alta y detalle de reservas, miembros, planes y espacios, renovaciones, historial, configuración y redirección de Equipo. |
| Portal, 8 | Inicio, reservas, nueva reserva, detalle de reserva, plan, perfil, espacios y detalle de espacio. |
| Acceso, 3 | Ingreso, recuperación y cambio de contraseña. |

Se comprobó el ancho del documento y del área principal, la presencia del título, los nombres de controles visibles y los errores de página. Se ajustaron los formularios de perfil, las métricas del miembro, la tabla de renovaciones, las etiquetas de archivos y enlaces y la generación de identificadores de los horarios semanales.

En las ventanas de cuentas, colaboradores, jornadas y menú móvil se probó Escape y la recuperación del foco. Las confirmaciones de cancelación, ocultamiento y borrado se probaron volviendo al formulario. La prueba de interfaz no ejecuta cobros ni borra registros de clientes.

## Temas y controles

El selector de la barra superior y el del ingreso comparten la preferencia del navegador. La primera visita sigue el tema del sistema. El tema claro usa un fondo gris perla y el oscuro usa grafito azulado. Los colores de superficies y controles se definen en `src/app/globals.css`. La prueba `theme-contrast.test.ts` comprueba las combinaciones principales de texto y fondo y los bordes de los campos.

- En **Personal**, elegí un perfil y ajustá los interruptores. El contador muestra los permisos opcionales activos. La consulta de reservas se mantiene siempre habilitada.
- En **Espacios**, podés cerrar un día y reabrirlo durante la edición sin perder sus franjas. Al guardar se envían solo los horarios activos.
- En **Planes**, la duración se expresa en días, semanas o meses según la vigencia. Los formularios de miembros, planes y espacios conservan el borrador ante un error de validación recuperable.
- En el **Resumen**, los indicadores de reservas de hoy y horas de la semana abren las vistas correspondientes para quienes tienen acceso a Agenda.
- En **Reservas**, el horario se muestra en horas y minutos. Un turno que termina en otra fecha incluye esa segunda fecha en la columna Horario.

Se comprobaron los 30 recorridos anteriores en ambos temas con Chromium a los tres anchos indicados. También se probó el cambio de tema al recargar, el manejo de interruptores con teclado, las acciones de mostrar y ocultar contraseña y la conservación de horarios tras un error del servidor.
