# Contraseña temporal publicada y comprobada — 2026-12-23

Vista previa: https://preview-huw3--clamor-conecta.amplify.app. Usuario propietario JLCHOY77; también admite su correo. La contraseña temporal se generó en memoria, se estableció mediante la administración oficial de Amplify y se entrega en la conversación. No se guarda en este documento, archivos del proyecto ni Git.

## Publicación
- Fuente funcional revisada336796c; documentación previa8b7cd05. PR1 abierta en migracion-amplify, sin fusionar a main.
- Despliegue k0scra3w05 SUCCEEDED, finalizado2026-12-23T10:35:41-05:00. Construcción Linux desde fuente.
- Nueva migración20261223150000_password_changes aplicada por vrumitt13b; el despliegue final reconoció las4 migraciones y no las repitió.
- Preview/Ohio us-east-2. AWS FREE/ACTIVE y registros HTTP de acceso/WAF sin activar. No se cambió plan ni se publicó producción.

## Recorrido real completo
Cuenta ficticia con rol viewer y contraseñas aleatorias en memoria. El estado preparing impidió cambio prematuro, datos, setup, fotos, reportes y respaldos. Establecer la clave temporal y revocar sesiones dejó únicamente acceso al cambio obligatorio.

Confirmación distinta, reutilización de la clave temporal y contraseña actual incorrecta fueron rechazadas conservando la obligación. El cambio válido devolvió200, eliminó la marca y permitió consultar datos con la nueva sesión. El SDK oficial verificó la identidad de esa sesión. Dos sesiones anteriores fueron rechazadas401; la contraseña temporal anterior también401. La nueva contraseña permitió entrar por usuario y correo. La página publicada mostró el título esperado.

Resultado PASS; cuenta del proveedor y filas ficticias eliminadas. No se crearon expedientes ni se completó la configuración en nombre del propietario.

El primer despliegue detectó un error de interoperabilidad: Amplify adjunta borrados de cookies anteriores a la cookie nueva. La aplicación los contaba como varias sesiones. Se corrigió, se reprodujo en regresión local y el recorrido real anterior pasó en el despliegue final. Los fixtures fallidos también fueron eliminados.

## Emisión propietaria comprobada
La solicitud expresa del propietario autorizó establecer su clave temporal. Se conservó su cuenta y correo verificado. Secuencia observada: marca preparing, contraseña por API administrativa oficial, revocación de sesiones anteriores y marca required. Login JLCHOY77 respondió200 con passwordChangeRequired:true; GET de cambio respondió required:true/ready:true; GET de estado devolvió403 PASSWORD_CHANGE_REQUIRED.

Se revocó la sesión usada para comprobar el acceso; reutilizarla produjo401. La obligación quedó required para que el propietario elija y confirme personalmente su contraseña definitiva. No se realizó ese cambio por él. No volver a emitir una contraseña sin una nueva necesidad autorizada.

## Evidencia y límites
154/154 pruebas en ejecución serial, tipos y build:amplify aprobados. Tres rondas del incremento cerradas: APPROVE WITH NITS,0 blockers. [Revisión y seguimientos](../reviews/clave-temporal.md): orden interno concurrente del proveedor no demostrado(L41), longitud Unicode(L42), regresiones permanentes de restricciones HTML(L45) y multiplicidad de cookies vivas(L47). Código actual de esos dos últimos casos comprobado independientemente; no equivalen a fallos actuales.

Las verificaciones AWS fueron HTTP/SDK, no un recorrido visual autenticado del propietario. El formulario real y sus restricciones se comprobaron localmente. La prueba de revocación real es secuencial; no demuestra todas las intercalaciones internas del proveedor. Ejecuciones paralelas anteriores sufrieron cierres de PostgreSQL temporal; la suite serial final terminó sin fallos.

## Continuación
El propietario entra, cambia y confirma su contraseña. Si aparece la configuración inicial, la completa. Después se comprueban en AWS las fichas, fotos, permisos positivos por sucursal, reportes y restauración; esa evidencia integral ya existe localmente. Mantener el guard de cambio en cualquier rollback mientras haya obligaciones pendientes.
