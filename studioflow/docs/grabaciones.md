# Grabaciones por reserva

## Publicar la carpeta

1. Creá una carpeta de Google Drive exclusiva para la sesión. En **Compartir**, dejá el acceso general restringido y agregá al cliente como lector. Verificá el correo que aparece en la reserva.
2. Desde una cuenta de administración o superadministración, entrá en **Reservas**. Buscá al miembro o al espacio y comprobá la fecha y la hora del turno.
3. Elegí **Agregar enlace**. Está disponible cuando la sesión comenzó y la reserva está confirmada o completada. Pegá el enlace de la carpeta y usá **Comprobar carpeta** para revisar su contenido en Drive. LatinVM valida el formato del enlace. El estudio comprueba el contenido y los permisos.
4. Elegí **Publicar grabaciones**. La vigencia empieza en ese momento, aunque la sesión haya ocurrido días antes. **Corregir enlace** conserva el vencimiento original. **Retirar entrega** quita la entrega y cualquier solicitud pendiente de esa reserva. Revisá también el acceso de la carpeta anterior en Drive.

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

En **Operación → Grabaciones**, buscá por cliente, correo o espacio. El registro se organiza en tres grupos.

- **Para borrar** reúne las carpetas cuyo plazo de recuperación ya terminó. El inicio de administración muestra cuántas quedan pendientes. Aparecen primero las más antiguas. Si hubo una solicitud sin reactivar, revisala antes de borrar la carpeta.
- **En recuperación** muestra las carpetas que hay que conservar y la fecha límite de cada una. Si reactivás una entrega, deja de aparecer acá y comienza su nuevo período de acceso.
- **Borradas** conserva el enlace privado de cada entrega, la reserva, el cierre y la fecha y el nombre de quien confirmó el borrado. Solo administración y superadministración ven el registro.

Cuando aparezca en **Para borrar**, verificá el cliente, el espacio y la fecha de la sesión. Elegí **Abrir en Drive**, borrá la carpeta en Google Drive y después elegí **Marcar como borrada** en LatinVM. La confirmación es manual. Si la marcaste por error, elegí **Corregir registro** para volver a pendientes. Esa corrección mantiene cerrado el acceso del cliente y deja los archivos de Drive como están.

Cada carpeta corresponde a una única reserva para evitar que alguien borre grabaciones con otro plazo vigente. Desde el vencimiento, las entregas se conservan en el historial y ya no admiten la opción **Retirar entrega**.

## Configuración técnica

Aplicá en orden las migraciones `20261230023334_booking_deliveries.sql`, `20261230025821_delivery_url_check.sql` y `20261230040840_delivery_drive_cleanup.sql` antes de desplegar la gestión. La tabla `private.booking_deliveries` solo se consulta desde el servidor. Los enlaces de Drive se omiten en el historial de auditoría, el listado de reservas y los recordatorios.

El aviso dentro del portal se calcula al consultar la página. La tarea diaria de notificaciones prepara también un correo por reserva y vencimiento que enlaza a la ficha con inicio de sesión. Con `EMAIL_TRANSPORT_MODE=log` se registra el aviso de correo sin enviarlo. Para envío real se requiere el transporte Resend configurado según el README.
