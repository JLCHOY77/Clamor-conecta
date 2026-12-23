---
status: approved
branch: migracion-amplify
base: 22dca86
approval: ejecución automática y solicitud expresa del propietario
---
# Plan de contraseña temporal
## 0. Global Constraints
Preview/Ohio, cuenta AWS FREE sin cambio. Propietario jlg477@gmail.com, usuario JLCHOY77. Autorizado establecer solo su clave temporal al terminar; nunca guardar esa clave ni la definitiva en código, archivos, Git, logs o documentación. No alterar proveedor, verificación de correo, permisos, expedientes, producción ni migraciones aplicadas. Los respaldos no restauran el estado privado de obligación de cambio.
## Context & constraints
Nuevo incremento sobre22dca86. Autenticación actual usa cookies del proveedor y verificación en cada operación. Propietario puede estar sin registro en public.users antes de setup. La marca debe usar el ID verificado del proveedor y no depender de ese registro.
## Architecture
Una tabla privada de obligaciones por identidad, con estados preparing y required y fecha. Preparing impide datos y cambio hasta finalizar la emisión; required permite cambiar la contraseña. No almacena contraseñas ni hashes. Un guard central en identity o antes de todas las rutas de datos cubre setup, state y operaciones; las rutas de estado/cambio se autentican expresamente sin ese bloqueo. Login comunica solo tras autenticación si requiere el cambio. Pantalla independiente española y redirección de Dashboard al recibir el código de obligación.
## Interfaces & contracts
GET /api/password-change: sesión verificada → {required,ready}; no usuario seleccionable. POST misma ruta: JSON {currentPassword,newPassword,confirmPassword}; origen exacto, cuerpo máximo4KB, tipos/longitudes y cuotas persistentes. Si la obligación no está ready, no llamar al proveedor. Bloqueo de fila serializa cambios concurrentes. POST oficial /auth/change-password con cookie de la misma identidad verificada, publishable key, Origin propio y revokeOtherSessions:true. No devolver token/cuerpo del proveedor. Validar éxito/identidad y cookie nueva; emitir cookie nativa privada y limpiar las anteriores. Eliminar la marca solo tras éxito validado. Ante fallo mantener marca y error seguro; si el proveedor cambió pero la app falló, la nueva clave permite volver a entrar y completar otro cambio, sin omitir el bloqueo. Nueva contraseña coincide con confirmación y difiere de actual.
## Data model & flow
Migración aditiva private.password_changes(identity_id clave primaria,state preparing|required,created_at); RLS y revocar PUBLIC/anon/authenticated. Emisión operativa final: marcar preparing, establecer clave mediante API/CLI administrativa oficial, revocar sesiones anteriores, cambiar a required. Solo marcar required tras éxito; interrupción mantiene bloqueo. Prueba de emisión del propietario abre sesión temporal, comprueba403 en state y estado requerido, cierra/revoca la sesión sin completar su cambio. Clave generada en memoria y entregada únicamente al usuario.
## Testing strategy
PostgreSQL real para flag, aislamiento por identidad, bloqueo de todas las rutas representativas, concurrencia y rollback. Frontera de proveedor exige método/ruta/cookie/contraseñas exactas y revocación; casos positivos y negativos, sin aceptar mocks que siempre responden éxito. Envío de formulario real con comprobación de confirmación y campos enviados. Tipos, suite completa y build:amplify. Panel de tres lentes, máximo3 rondas de este incremento. Prueba AWS con cuenta ficticia antes de emitir clave real.
## Sequencing & tasks
T1 — unidad acoplada: migración, guardas, ruta de cambio/estado, login, formulario y cliente, pruebas. Un responsable de código; raíz mantiene docs y preparación cloud. RED→GREEN de comportamientos nuevos; no reabrir ni ampliar pruebas ajenas para mejoras opcionales.
T2 — revisión y publicación preview, prueba real con eliminación de fixture, emisión de contraseña temporal propietaria y entrega. Raíz responsable; no delegar credenciales reales. La autorización actual y publicación preview vigente cubren este flujo; no fusionar main.
## Risks & open decisions
Proveedor externo y PostgreSQL no comparten transacción; fallo posterior conserva obligación, nunca abre datos. Cambio de contraseña con revokeOtherSessions genera nueva cookie; validar y copiar exactamente una cookie de sesión, sin exponer token. Retener estado preparing si falla emisión. Supuestos del formulario quedan review-after; ninguna decisión bloqueante.
## Review Workload Forecast
Objetivo inferior1600 líneas y20 archivos funcionales; riesgo2 por autenticación/migración, panel correctness/security/tests. No modificar la base ya publicada ni reabrir acceso-usuario/T1.
## Sources
https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-password.html — changePassword y verificación de contraseña actual.
https://docs.aws.amazon.com/amplify/latest/userguide/backend-users.html — setUserPassword administrativo y revocación explícita de sesiones.
SDK instalado documenta /auth/change-password y nueva sesión al usar revokeOtherSessions. No se modifica la verificación criptográfica del proveedor.

## Reversión
Antes de emitir una clave real, la migración es aditiva y volver al código anterior no cambia contraseñas. Después de emitirla, no desplegar una versión que omita el guard mientras existan obligaciones pendientes: mantener el guard o resolver/bloquear las cuentas afectadas mediante la operación administrativa autorizada. Un rollback de código no deshace una contraseña del proveedor.

## Ajuste de interoperabilidad observado en AWS
El proveedor devuelve borrados de cookies de sesión anteriores junto con la nueva. La unicidad se aplica a la sesión viva: se ignoran solo entradas nativas con valor vacío y Max-Age exactamente0. Cualquier otra entrada nativa cuenta y debe satisfacer las validaciones existentes; múltiples vivas o atributos inválidos siguen causando rechazo. El SDK verifica la identidad de la nueva sesión antes de retirar la obligación. No se transmite directamente al navegador el conjunto de cookies del proveedor.
