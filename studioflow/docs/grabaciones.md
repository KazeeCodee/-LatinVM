# Grabaciones por reserva

## Publicar la carpeta

1. Con una cuenta de administración o superadministración, entrá en **Operación → Grabaciones**. Se abre **Para publicar**. Buscá por cliente, correo o espacio y comprobá la fecha y la hora de la sesión.
2. En la fila de la sesión, elegí **Agregar enlace**. El formulario se abre en la misma fila y muestra el nombre y el correo del cliente. Si falta una reserva sin entrega, verificá que la sesión haya comenzado y esté confirmada o completada. El titular debe tener una cuenta de miembro activa con el mismo correo que su ficha.
3. Creá una carpeta de Google Drive exclusiva para esa sesión. En **Compartir**, dejá el acceso general restringido y agregá como lector el correo que figura en el formulario.
4. Pegá el enlace en **Carpeta de Google Drive** y elegí **Comprobar carpeta**. LatinVM valida el formato del enlace. Revisá el contenido y los permisos en Drive antes de continuar.
5. Elegí **Publicar grabaciones**. Los 30 días de acceso empiezan en ese momento. Se abre **Publicadas** con la entrega y su vencimiento. Para continuar con otra sesión, volvé a **Para publicar**.

También podés publicar desde **Reservas → Agregar enlace**. En la ficha de la reserva, **Corregir enlace** conserva el vencimiento original. **Retirar entrega** quita la entrega mientras sigue vigente. Si cambiás o retirás la entrega, revisá también los permisos de la carpeta anterior en Drive.

## Qué ve el cliente

Desde **Mi perfil → Mis reservas** puede consultar todo el historial. **Mis grabaciones** abre el filtro **Con grabaciones**. Cada sesión muestra su propio estado y la fecha de vencimiento en horario de Buenos Aires.

| Momento | Acceso desde LatinVM |
| --- | --- |
| Primeros 30 días desde la publicación | **Abrir en Drive** verifica en cada clic que la sesión pertenece al miembro y la entrega sigue vigente. |
| Últimos 7 días de acceso | **Mi estudio** destaca la sesión y muestra cuánto tiempo queda para descargar los archivos. |
| Durante los 30 días siguientes al vencimiento | El acceso se bloquea. El cliente puede elegir **Solicitar recuperación** una vez. El pedido no genera un cobro. |
| Terminado el período de recuperación | El historial conserva la reserva y muestra **Grabaciones no disponibles**. |

## Vencimientos y recuperaciones

**Reservas → Vencidas** ordena las entregas por vencimiento, empezando por los más recientes. Retirá el permiso del cliente en Drive cuando venza la entrega. LatinVM controla la apertura desde el portal. Una persona que guardó el enlace directo podrá seguir usándolo mientras conserve los [permisos de Drive](https://support.google.com/drive/answer/2494893?hl=es-419). LatinVM guarda el enlace en la base privada. Los archivos permanecen en Drive.

El inicio de administración muestra las solicitudes pendientes. Desde **Reservas → Solicitudes → Revisar solicitud**, verificá la carpeta y acordá el importe y la forma de pago con el cliente. Cuando el estudio haya cobrado, compartí la carpeta nuevamente en Drive, marcá la confirmación del pago y elegí **Reactivar por 30 días**. Hacelo antes del fin del período de recuperación. El nuevo plazo comienza al reactivar el acceso. La operación queda en la auditoría y conserva el saldo de horas del plan.

## Registro y borrado en Drive

En **Operación → Grabaciones** podés buscar por cliente, correo o espacio en cada una de las cinco pestañas.

- **Para publicar** muestra las sesiones que ya comenzaron y todavía no tienen una entrega.
- **Publicadas** reúne las entregas con acceso vigente.
- **Para borrar** reúne las carpetas cuyo plazo de recuperación ya terminó. El aviso **Carpetas de Drive para borrar** del inicio de administración abre esta pestaña. Aparecen primero las más antiguas. Si hubo una solicitud sin reactivar, revisala antes de borrar la carpeta.
- **En recuperación** muestra las carpetas que hay que conservar y la fecha límite de cada una. Si reactivás una entrega, deja de aparecer acá y comienza su nuevo período de acceso.
- **Borradas** conserva el enlace privado de cada entrega, la reserva, el cierre y la fecha y el nombre de quien confirmó el borrado. Solo administración y superadministración ven el registro.

Cuando aparezca en **Para borrar**, verificá el cliente, el espacio y la fecha de la sesión. Elegí **Abrir en Drive**, borrá la carpeta en Google Drive y después elegí **Marcar como borrada** en LatinVM. La confirmación es manual. Si la marcaste por error, elegí **Corregir registro** para volver a pendientes. Esa corrección mantiene cerrado el acceso del cliente y deja los archivos de Drive como están.

Cada carpeta corresponde a una única reserva para evitar que alguien borre grabaciones con otro plazo vigente. Desde el vencimiento, las entregas se conservan en el historial y ya no admiten la opción **Retirar entrega**.

## Configuración técnica

Aplicá en orden las migraciones `20261230023334_booking_deliveries.sql`, `20261230025821_delivery_url_check.sql` y `20261230040840_delivery_drive_cleanup.sql` antes de desplegar la gestión. La tabla `private.booking_deliveries` solo se consulta desde el servidor. Los enlaces de Drive se omiten en el historial de auditoría, el listado de reservas y los recordatorios.

El aviso dentro del portal se calcula al consultar la página. La tarea diaria de notificaciones prepara también un correo por reserva y vencimiento que enlaza a la ficha con inicio de sesión. Con `EMAIL_TRANSPORT_MODE=log` se registra el aviso de correo sin enviarlo. Para envío real se requiere el transporte Resend configurado según el README.
