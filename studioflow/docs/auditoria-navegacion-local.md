# StudioFlow · auditoría local de navegación y operación

**23 de diciembre de 2026** · Windows, Next.js 16.5.3 en modo de desarrollo, Chromium y el proyecto real de Supabase.

## Qué se reprodujo

- En una ventana de 1366 × 700, el documento crecía con el contenido. Al bajar en el inicio, el borde superior del menú llegó a −468 px. La barra superior se quedó en 0 px.
- Cada sección volvía a mostrar el título genérico, la misma descripción y un estado de turno sin respaldo en datos. En 375 px la agenda del día quedaba por debajo de cinco tarjetas apiladas. Había dos controles de tema y dos copias de la identidad.
- Se repetía la consulta de usuario en el proxy y la capa de acceso. Las consultas simultáneas compartían una sola conexión en desarrollo. El panel descargaba listas para contar miembros y alertas. Renovaciones calculaba cuatro totales por separado.
- El cálculo de la semana dependía del huso horario del servidor. Los vencimientos anteriores a la hora actual podían quedar fuera del inicio y aparecer como pendientes en Renovaciones.
- La agenda descargaba todo el historial. Su grilla ocultaba la madrugada y usaba el huso horario del navegador. Las búsquedas y algunos filtros forzaban recargar la página.
- Los estados internos aparecían en inglés, las tablas escondían acciones fuera del ancho móvil y el alta de reserva podía presentar selectores obligatorios sin opciones. Los enlaces de detalle mal formados podían terminar en errores de base. El reintento de Renovaciones usaba una propiedad que dejó de existir en esta versión de Next.

## Cambios y comprobación

El panel y el portal tienen una altura limitada a la ventana. El contenido y el menú largo tienen desplazamientos independientes. En Configuración, tras desplazar el contenido 820 px, el documento y las dos barras siguieron en 0 px. Equipo abrió arriba. Al volver, Configuración recuperó los 820 px. En pantallas bajas se puede desplazar el menú sin mover la página. Al contraerlo se amplía la superficie de trabajo.

Se incorporaron un título por pantalla, enlaces de retorno, navegación por teclado, búsqueda sin recarga, estados de espera, errores recuperables y acciones según permisos. El inicio muestra la agenda, el uso de los espacios, las cancelaciones y los pasos que faltan para aceptar reservas. Las tablas de registros se reorganizan según el ancho del panel. Reservas y Miembros consultan 30 registros por página y uno adicional para detectar si hay otra página.

El proxy usa [getClaims de Supabase](https://supabase.com/docs/reference/javascript/auth-getclaims). Las páginas y acciones protegidas siguen consultando el usuario y el estado del perfil antes de acceder a datos. Se reutiliza la conexión de desarrollo entre recargas de módulos con un máximo predeterminado de tres conexiones locales. Se mantiene el límite configurable y el valor de producción. Los conteos y sumas se hacen en PostgreSQL. Las fichas agrupan lecturas independientes.

La agenda trabaja con la hora de Buenos Aires. Consulta un intervalo de 49 días que cubre la grilla de seis semanas y la semana previa al inicio del mes. Incluye eventos que cruzan los límites. Al cambiar de período solicita otro intervalo si hace falta. En celular abre el día. Se verificó el paso de diciembre a enero y que al filtrar se conserve la semana seleccionada.

## Rendimiento observado

Misma sesión de administración, ancho de 1366 px y recorrido por las nueve secciones. Las dos primeras columnas miden desde el clic hasta el contenido en Chromium, con las rutas ya compiladas. Se comparan una vuelta inicial y la mediana de tres vueltas finales sin ejecutar otras pruebas en paralelo. La última columna mide la respuesta de Next en la vuelta inicial y la última vuelta final. Son mediciones locales sobre pocos registros. La compilación inicial, la carga de la PC y la red también afectan los tiempos.

| Sección | Contenido antes | Contenido después | Servidor antes → después |
| --- | ---: | ---: | ---: |
| Inicio | 3287 ms | 1327 ms | 3200 → 1275 ms |
| Reservas | 1105 ms | 1018 ms | 1036 → 973 ms |
| Agenda | 1876 ms | 1531 ms | 1746 → 1308 ms |
| Renovaciones | Sin dato comparable | 1335 ms | 2900 → 1276 ms |
| Espacios | 2691 ms | 863 ms | 2600 → 799 ms |
| Planes | 1154 ms | 873 ms | 1052 → 850 ms |
| Miembros | 1333 ms | 1050 ms | 1240 → 1009 ms |
| Equipo | 1277 ms | 1032 ms | 1190 → 956 ms |
| Configuración | 1741 ms | 1047 ms | 1618 → 984 ms |

El inicio redujo el tiempo hasta ver los datos un 60 %. En las tres vueltas finales, la primera señal visual de navegación apareció entre 22 y 64 ms. Para Renovaciones la medición inicial de navegador capturó el indicador de espera, por eso se excluye ese valor. En Espacios la consulta inicial tuvo más variación, con otra apertura directa de 1114 ms. Una ficha sin compilar tardó 17,1 s bajo carga, de los cuales 15,4 s correspondieron a la preparación de la ruta por Next. Los valores de la tabla no pronostican el rendimiento de un despliegue.

## Evidencia y límites

- Se ejecutaron las pruebas unitarias y de componentes, lint y la compilación de producción. Pasaron 281 pruebas en 100 archivos. La revisión de dependencias de producción con npm no informó vulnerabilidades conocidas.
- Se comprobaron 20 consultas de lectura con la conexión real, incluidas las del portal. Se probaron las nueve secciones del menú, las cuatro pantallas de alta, filtros, búsquedas, fichas existentes y enlaces inválidos. Se revisaron anchos de 320 a 1366 px, modo oscuro, menú compacto y vista móvil. El escenario de [Playwright](../tests/e2e/support/verify-workspace.ts) se ejecutó con sesión autenticada. El [spec](../tests/e2e/workspace.spec.ts) usa los datos de prueba del entorno aislado cuando se ejecuta en la suite de integración.
- Durante esta revisión se dejó intacta la información operativa. El estudio tenía cero espacios, un plan archivado, un miembro suspendido y cero reservas. No se cambió la suspensión, no se crearon cuentas de prueba y no se procesaron cobros ni envíos. La [prueba posterior del circuito completo](pruebas-circuito-local.md) cubrió acceso de miembros, escrituras y concurrencia con registros temporales identificados en Supabase real.
- El servidor local utiliza correo en modo de registro. No se realizó despliegue ni migración de hosting. La salida comercial requiere comprobar el entorno público, la entrega de correos, el control de frecuencia compartido y las operaciones reales previstas en la [lista de lanzamiento](checklists/production-go-live.md).
