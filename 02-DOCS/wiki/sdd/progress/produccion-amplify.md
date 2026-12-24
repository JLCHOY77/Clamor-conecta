# Progreso — producción
Fecha: 2026-12-24. Base de preparación: 1e28f2744f7bec92a19b173bcb1c118d756a1c7e, migracion-amplify.

- [x] T1: inventario solo lectura. AWS FREE/ACTIVE, backend READY; production sin rama, URL ni variables. HTTP logs producción activos al 5%; registros de base activos. Preview: 1 persona, 1 visita, 4 sucursales, 1 usuario activo, 1 ficha. Ningún expediente descargado.
- [x] Comprobación base: 183 pruebas, 183 pasan, 0 fallan; typecheck y build:amplify correctos.
- [x] T2: dependencias corregidas, 183/183 pruebas, tipos y build correctos. Auditoría: 0 críticos; revisión independiente APPROVE, 0 hallazgos en ronda 1. Preview AWS 5hicp1k51v SUCCEEDED; lectura pública y conteos posteriores correctos. Lint global no aprobado, limitación documentada.
- [x] T3: [procedimiento concreto de publicación y recuperación](../releases/produccion-amplify.md), sin ejecutarlo.
- [x] T4: despliegue productivo SUCCEEDED y backend READY; ajuste HTTP/WAF autorizado específicamente, aplicado y leído de vuelta (DISABLED/0 en CloudWatch y S3).
- [x] T5: el propietario confirmó «si llego el correo» y después «si logre ingresar». Acceso personal aceptado; contraseña no solicitada, leída ni almacenada por el agente. Las cuatro sucursales constan en la comprobación autenticada previa.

## Decision queue
- P1 resuelto 2026-12-24: el usuario respondió «si, aprobado» al estreno con cuatro sucursales, sin personas de prueba, JLCHOY77 y contraseña nueva privada, conservando preview y plan actual. Publicación e inicialización autorizadas; no implica permiso para cambiar a pago ni merge a main.
- P2 review-after: producción limpia con cuatro sucursales; Apolo Creed se conserva en preview. Base: constitución sin ejemplos y solicitud de ejemplo explícita.
- P3 review-after: usar dominio asignado por Amplify y respaldo manual. No hay destino de copia automática ni servicio pagado contratado.
- P4 resuelto 2026-12-24: tras el rechazo inicial de la revisión automática, el usuario respondió «autorizado» a la pregunta específica sobre registros técnicos HTTP/firewall. El ajuste se ejecutó con esa autorización y se comprobó DISABLED/0 para ambos tipos y ambos destinos. No se cambió el firewall, la auditoría funcional ni los registros PostgreSQL.

## Evidencia inicial
- `/private/tmp/clamor-production-checks.log`: suite base y compilación.
- `/private/tmp/clamor-production-npm-audit.json`: 44 avisos por paquetes, árbol completo.
- `/private/tmp/clamor-production-runtime-audit.json`: 18 avisos por paquetes con omit=dev.
- AWS CLI 2.44.7: documentación de deploy confirma rama production automática y base vacía para el primer despliegue.
- Fuentes: [backend AWS](https://docs.aws.amazon.com/amplify/latest/userguide/backend-database.md), [precios y límites](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md).

## Revisión y reproducibilidad
Head funcional 384e66d22d4e5c02df19bd8b9957f59191e6571d. [Revisión independiente](../reviews/produccion-amplify.md): APPROVE, 0 hallazgos. npm ci --dry-run --ignore-scripts correcto; manifiesto/lock coinciden. Comprobación limitada de patrones de secretos del diff de dependencias sin coincidencias; no equivale a un escaneo completo.

## Calificación AWS completada
Despliegue preview 5hicp1k51v SUCCEEDED desde checkout deefe9da50d508a0a5a6a2457fdd00e1a55b0e1f, con el mismo código funcional revisado. Página HTTP 200, ocho activos JavaScript y controles PDF/impresión con su CSS de encabezado publicados. Backend READY; cuatro migraciones aplicadas, cero pendientes, sin drift comunicado. Conteos después: 1 persona, 1 visita, 4 sucursales, 1 usuario activo, 1 ficha; coinciden con el inventario inicial. FREE/ACTIVE confirmado después. Producción mantiene URL «-», sin despliegue. No se repitió acceso autenticado del propietario ni se exportó su ficha.

Ejecución T4/T5 autorizada por el usuario. Se verifica nuevamente el estado de AWS antes de configurar y desplegar. Ninguna credencial temporal anterior debe reutilizarse.

## Producción publicada e inicializada
2026-12-24: aprobación registrada en d8fc1abe0c0c5686a9f1fca54fe42c9c65406aa2. Variables del propietario configuradas y comparadas con los valores autorizados sin exponer otras variables. Despliegue n38ynpiwka SUCCEEDED; activo en https://clamor-conecta.amplify.app. Cuatro migraciones aplicadas, cero pendientes; backend READY; entorno SCOPED y plan FREE/ACTIVE después.

El proveedor de preview confirmó EmailVerified=true para el correo propietario ya confirmado anteriormente por el usuario. Con esta evidencia y la aprobación del alta se creó una cuenta nueva verificada en production, contraseña aleatoria únicamente en memoria y sin copiar credenciales de preview. El script operativo comprobó producción sin cuentas/datos antes de crearla. Inicio real mediante /api/login con JLCHOY77; /api/setup creó administrador y cuatro sucursales; /api/state confirmó rol/alias/sucursales. La sesión de comprobación fue revocada y devolvió 401 después del cierre.

Conteos posteriores: producción 0 personas, 0 visitas, 4 sucursales, 1 usuario activo, 0 fichas. Preview conserva 1 persona, 1 visita, 4 sucursales, 1 usuario activo y 1 ficha. Login/logo productivos HTTP200, marca y no-referrer correctos.

No reejecutar .local-tools/bootstrap-production-owner.mjs: la cuenta ya existe y la contraseña aleatoria de provisión no se conservó. El usuario elegirá su contraseña personalmente. No hay clave genérica para comunicar.

## Ajuste de registros y correo de acceso completados
Autorización específica: «autorizado». logs-config edit terminó con código 0. Lectura posterior: HTTP y WAF DISABLED/0 tanto en CloudWatch como S3; registros de base CloudWatch permanecen ENABLED. No se modificaron reglas de firewall ni tablas de auditoría.

Se ejecutó una vez .local-tools/send-production-password-link.mjs. Verificó despliegue activo, configuración de registros y cuenta propietaria, y llamó al método oficial requestPasswordReset con retorno a https://clamor-conecta.amplify.app/login. El proveedor aceptó la solicitud para jlg477@gmail.com; código de salida 0. No se leyó ni imprimió contraseña o token. El propietario confirmó después la recepción y el ingreso. No reenviar automáticamente ni volver a crear la cuenta.

## Cierre aceptado por el propietario
2026-12-24: «si logre ingresar» confirma el acceso personal después del correo de contraseña. T1–T5 completadas para el alcance de estreno aprobado. Producción: https://clamor-conecta.amplify.app. No se consultaron nuevamente expedientes ni se hicieron cambios en la aplicación al registrar esta confirmación.

Se conservan las limitaciones documentadas: copias externas manuales, avisos residuales de dependencias y lint global no aprobado. No se declara cubierto trabajo posterior ni se fusiona main. La PR1 sigue abierta; esto no impide el despliegue desde fuente ya verificado. [Guía de operación, respaldo y recuperación](../releases/produccion-amplify.md).
