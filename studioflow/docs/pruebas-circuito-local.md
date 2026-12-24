# StudioFlow · Prueba local de miembros, reservas y renovaciones

**23 de diciembre de 2026, Buenos Aires.** Se usó la aplicación en 127.0.0.1 con Chromium y sesiones independientes de Playwright en escritorio y móvil. La autenticación y los datos correspondían al proyecto real de Supabase. Se contrastaron los resultados del navegador con las filas de PostgreSQL. Se usó la conexión configurada en el proyecto.

## Permisos verificados

| Rol | Alcance | Comprobación |
| --- | --- | --- |
| Superadministrador | Administración completa del equipo | Disponía de los tres roles internos al crear un usuario. Creó al administrador temporal. |
| Administrador | Configuración, miembros, espacios, planes, agenda, pagos y renovaciones | Al crear personal solo podía asignar el rol de operador. Gestionó las dos membresías. |
| Operador | Inicio interno, reservas y agenda | Creó y canceló reservas. Las secciones de gestión restringidas redirigieron al inicio. |
| Miembro | Portal individual, perfil, plan, espacios y reservas propias | Pudo reservar desde el teléfono. El segundo miembro no pudo consultar la reserva del primero. |

El miembro es el cliente del estudio. Los tres roles internos tienen distinto alcance de gestión. Las reglas están en [roles](../src/lib/permissions/roles.ts) y [permisos](../src/lib/permissions/guards.ts).

## Recorridos y resultados

| Caso | Resultado comprobado |
| --- | --- |
| Alta y acceso | Dos miembros con 12 cupos en el plan semanal. Cambio de teléfono persistido, rechazo de contraseñas distintas e inicio de sesión con la nueva contraseña. |
| Suspensión y reactivación | Se actualizaron la ficha y el perfil. Al volver al portal se redirigió al acceso. El plan salió de la lista de cobros y el miembro volvió a entrar con su saldo de 5 cupos después de la reactivación. |
| Competencia por el mismo turno | Dos sesiones eligieron el mismo espacio y horario. Una reserva confirmada descontó 4 cupos. La otra sesión conservó sus 12 cupos. Al repetir tras la corrección se borró el horario ocupado y se pudo elegir otro sin perder el día. |
| Reprogramación | Un turno de 2 horas pasó a 3 horas a razón de 2 cupos por hora. El saldo pasó de 8 a 6. |
| Cancelaciones | Dos cancelaciones simultáneas devolvieron una sola vez los 6 cupos. Cancelar con menos de 24 horas conservó el consumo. Cancelar después de renovar no agregó cupos de un ciclo anterior. Una cancelación del operador devolvió 2 cupos. |
| Vigencia y límites | El servidor rechazó la reserva posterior al vencimiento. El formulario corregido omitió esas fechas, deshabilitó duraciones que excedían el saldo y explicó los límites diarios y semanales. Con saldo cero no se pudo reservar. |
| Ajuste manual | Con saldo cero, restar 2 mostraba un error 500. Tras la corrección, la ficha mostró el motivo y conservó lo escrito. Sumar 3 dejó 15 totales, 12 usados y 3 disponibles. |
| Pago simultáneo | Dos confirmaciones del mismo vencimiento generaron una sola renovación por transferencia. El vencimiento pasó del 30 de diciembre al 6 de enero y el saldo volvió de 8 a 12. |
| Comprobantes e importes | Se rechazó la fecha futura. Se comprobó el requisito de referencia para transferencia. Al abrir nuevamente el mismo plan se rechazó la referencia repetida para el mismo medio, tanto en transferencia como en tarjeta. Se conservaron los datos y se exigió marcar de nuevo la verificación. |
| Cambio de plan | Se canceló la asignación semanal y se activó una mensual con 20 cupos. El historial conservó el pago en efectivo de la asignación anterior. |
| Renovación vencida | Se adelantó artificialmente el vencimiento únicamente en la asignación mensual de prueba, todavía sin reservas. Inicio y Mi plan mostraron el vencimiento, con cero cupos disponibles. Tras registrar el pago, el ciclo se extendió un mes desde la renovación y una reserva nueva dejó 18 de 20 cupos. |
| Conciliación | El historial mostró tres registros y cero vencimientos pendientes de los dos miembros. Transferencia y efectivo por ARS 12.345,67 cada uno y tarjeta por ARS 9.876,55. |

## Verificación y limpieza

- Pasaron 288 pruebas en 100 archivos con `npm test -- --maxWorkers=4 --testTimeout=20000`. Pasaron `npm run lint` y `npm run build`. La auditoría de dependencias de producción informó cero vulnerabilidades conocidas.
- La prueba con navegador fue específica para estas cuentas. Se agregaron casos de regresión para el entorno de integración separado en [booking-concurrency.test.ts](../tests/integration/booking-concurrency.test.ts). No se ejecutaron los comandos generales de integración ni de E2E sobre producción.
- Antes de retirar los datos se comprobaron los correos y nombres temporales, las identidades en Auth, la pertenencia de cada reserva, los saldos y los identificadores de las entregas. Los 63 avisos quedaron en estado omitido con correo en modo de registro.
- Se retiraron 4 cuentas temporales, 2 fichas de miembro, 2 planes, 3 asignaciones, 1 espacio, 6 reglas, 10 reservas, 15 entradas de historial, 3 renovaciones y sus registros de prueba. La verificación posterior dio cero coincidencias en las 12 categorías consultadas, incluido Auth.
- Se conservaron el superadministrador activo, el miembro suspendido, el plan archivado y la renovación previa. El estudio quedó con cero espacios y cero reservas. El acceso local y `/api/health/ready` respondieron HTTP 200 después de la limpieza.

## Alcance comercial

Se verificó el registro manual de pagos informados al estudio. No se movió dinero ni se validó una pasarela externa. La entrega de correo real, la operación en el dominio público y los controles de producción requieren su propia comprobación. El estudio necesita cargar sus espacios, horarios y planes comerciales antes de aceptar reservas. Esta etapa se mantuvo local y no incluyó la migración a Vercel.
