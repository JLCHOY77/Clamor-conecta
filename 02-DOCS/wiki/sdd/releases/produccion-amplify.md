# Estreno de producción — procedimiento preparado
Fecha: 2026-12-24. Publicación n38ynpiwka SUCCEEDED desde d8fc1abe0c0c5686a9f1fca54fe42c9c65406aa2. URL: https://clamor-conecta.amplify.app. Cuenta y cuatro sucursales inicializadas. Ajuste de registros autorizado y aplicado. El propietario confirmó la recepción del correo y su ingreso personal: «si logre ingresar». Entrega del estreno completada.

## Alcance para aprobar
Publicar Clamor Conecta en el entorno production de la aplicación existente, en Ohio. Mantener preview con su ejemplo. Estrenar producción sin personas ni movimientos, con Central, San Miguelito, Chorrera y Chiriquí. Cuenta propietaria: jlg477@gmail.com / JLCHOY77; establecer una contraseña privada nueva. Mantener el plan actual, sin dominio comprado, sin merge a main y sin copias automáticas externas.

## Antes de ejecutar
1. Confirmar aprobación explícita de este alcance y commit revisado. Árbol limpio; no subir cambios locales no revisados.
2. Consultar el plan AWS mediante el wrapper `01-TOOLS/AWS/aws.sh`, que usa la sesión del proyecto y Ohio. Detener si la cuenta no sigue FREE/ACTIVE o AWS exige contratar un plan.
3. Leer production otra vez. Si ya tiene despliegue o datos, detener el procedimiento de primer estreno y revisar el nuevo estado; nunca restaurar o borrar por defecto.
4. Confirmar `SCOPED` en el entorno. El rol IAM vinculado tiene PowerUserAccess como política adjunta, pero Amplify limita lo que puede asumir la aplicación mediante SCOPED. No ampliar este modo.

## Preparación de producción tras aprobar
Configurar solo las dos variables propias de Clamor; los valores del backend los proporciona Amplify por entorno. Los dos comandos de variables se ejecutaron y verificaron. El de registros fue rechazado inicialmente; después de la autorización específica «autorizado», se ejecutó y comprobó DISABLED/0. Los comandos siguientes son registro del procedimiento ya completado:

```sh
bash 01-TOOLS/AWS/aws.sh amplifygen3 var set CLAMOR_OWNER_EMAIL jlg477@gmail.com --app clamor-conecta --env production --output json
bash 01-TOOLS/AWS/aws.sh amplifygen3 var set CLAMOR_OWNER_USERNAME JLCHOY77 --app clamor-conecta --env production --output json
bash 01-TOOLS/AWS/aws.sh amplifygen3 logs-config edit --app clamor-conecta --env production --access-log-cwl-sampling-rate 0 --access-log-s3-sampling-rate 0 --firewall-log-cwl-sampling-rate 0 --firewall-log-s3-sampling-rate 0 --output json
```

El último comando desactiva recolección de peticiones HTTP/WAF, que pueden contener enlaces de recuperación. No altera la auditoría de operaciones de la aplicación. Revisar los registros de base antes del estreno y no imprimir su contenido; cualquier cambio adicional se documenta. Leer de vuelta nombres de variables y configuración, ocultando valores sensibles.

## Desplegar y observar
El comando siguiente envía el código filtrado por `.amplifyignore`; AWS instala con npm ci, aplica las migraciones y compila para Linux. No se usa un paquete local antiguo:

```sh
bash 01-TOOLS/AWS/aws.sh amplifygen3 deploy --app clamor-conecta --env production --no-wait --query '{Id:DeploymentId,Status:Status,Environment:EnvironmentName}' --output json
```

Con el identificador devuelto, ejecutar `amplifygen3 deployment get --id ID --watch` mediante el mismo wrapper. Anotar ID, estado terminal, commit y URL. Consultar backend y migraciones. HTTP 200 por sí solo no demuestra acceso autenticado. No inventar el enlace antes de que AWS lo asigne.

## Propietario e inicio
Provisionar únicamente la cuenta propietaria en el backend production, con contraseña aleatoria no impresa, enviada a la CLI por entrada estándar. No copiar hashes ni contraseñas de preview. Ejecución observada: el proveedor confirmó que el correo del propietario ya estaba verificado en preview; junto con la aprobación expresa del alta, se utilizó esa evidencia para crear su cuenta productiva verificada. No se trasladaron contraseñas ni sesiones. Tras el enlace de la plataforma, el propietario confirmó que pudo ingresar; su contraseña privada no se consultó.

El alias JLCHOY77 funciona antes del setup mediante las variables del propietario. La primera sesión verificada permite el setup existente, que crea las cuatro sucursales y el administrador de forma atómica. Confirmar en sesión real: rol administrador, cuatro sucursales, cero personas, cero visitas. No introducir expedientes ficticios para probar producción.

## Respaldo y límites
La exportación administrativa incluye personas, movimientos, fotos, fichas generales/confidenciales, sucursales, permisos y auditoría; no conserva contraseñas gestionadas. Descargarla y guardarla fuera de la base es responsabilidad operativa. Crear una copia al terminar jornadas con cambios y antes de modificaciones importantes. El indicador de última copia indica generación, no acredita que exista un archivo externo recuperable.

La restauración existente solo admite sistema sin personas y valida integridad y referencias; otras cuentas se revisan/reactivan después. No usarla como ensayo destructivo sobre producción. La suite local ya ejercita respaldo/restauración. El verificador auxiliar `scripts/backup-verify.mjs` no sustituye la validación completa de fichas del servidor.

El plan Basic no incluye restauración puntual administrada y puede pausar un backend tras siete días sin uso; también aplica límites de capacidad. No prometer disponibilidad continua ni copias externas automáticas. Fuente: [AWS, precios y límites](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md). AWS FREE/ACTIVE se verificó el 24 de diciembre; no equivale a garantía de ausencia de todos los cargos posibles.

## Recuperación
Si falla el primer despliegue, no hay versión productiva anterior a la que volver: conservar preview, resolver el fallo y repetir sobre el mismo entorno, sin eliminar el backend. Si se publica pero el acceso falla, no anunciar el estreno operativo. Tras futuras versiones, volver al despliegue anterior revierte código, no los datos; una restauración de datos requiere su propio respaldo y alcance aprobado.

## Entrega completada
- [x] aprobación del alcance final: «si, aprobado», 2026-12-24
- [x] variables leídas de vuelta; registros actuales HTTP/WAF DISABLED/0
- [x] ajuste HTTP/WAF autorizado específicamente y aplicado tras resolver el rechazo inicial
- [x] despliegue SUCCEEDED y URL vigente
- [x] backend y migraciones correctos
- [x] propietario verificado y acceso real con JLCHOY77 comprobado; sesión de comprobación revocada
- [x] cuatro sucursales, cero ejemplos
- [x] plan FREE/ACTIVE comprobado después; procedimiento de respaldo documentado
- [x] correo para elegir contraseña solicitado tras resolver el ajuste de registros; proveedor aceptó la solicitud
- [x] flujo privado de contraseña e ingreso personal aceptados por la confirmación del propietario «si logre ingresar»; no se inspeccionó su contraseña
