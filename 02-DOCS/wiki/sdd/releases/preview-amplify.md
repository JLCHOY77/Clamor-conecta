# Vista previa publicada

Última publicación: mantenimiento de dependencias para preparar producción, 2026-12-24. Next16.5.3/React19.2.9; despliegue5hicp1k51v SUCCEEDED desde checkoutdeefe9d, fuente384e66d.183/183, tipos/build y revisión independiente sin hallazgos. Página/activos públicos y conteos comprobados; migraciones4aplicadas/0pendientes, backendREADY y AWSFREE/ACTIVE. Producción aún no publicada. [Evidencia](../verifications/produccion-amplify-2026-12-24.md).

Interfaz vigente: controles de Excel/PDF del historial y descarga/impresión de ficha en el encabezado, junto al movimiento. Publicación anteriorrmik6hjni6SUCCEEDED, comprobada2026-12-23a15:13Panamá; fuente2b515dd, checkout9e503fb.56/56 pertinentes, tipos/build, capturas escritorio/móvil y revisión final sin hallazgos nuevos. [Evidencia del ajuste](../../ftd/botones-expediente-arriba.md).

Publicación anterior: descarga PDF e impresión de la ficha con cinco líneas y espacios manuscritos. Despliegue ksx9vomdwt SUCCEEDED el2026-12-23, comprobado14:26Panamá. Fuente1166686, checkout15aa552;183/183, tipos/build, revisión APPROVE WITH NITS sin bloqueos. Botones verificados en activos publicados, fuentesHTTP200 y exportación sin sesión401. AWSFREE/ACTIVE. [Evidencia actual](../verifications/ficha-pdf-2026-12-23.md).

La función usa los datos guardados de la sucursal seleccionada y respeta permisos. No se exportó ni modificó el expediente real para probar. Impresión física no ensayada; diálogo verificado con Chrome local. Seguimientos L76/L77 documentados en revisión. PR1abierta, sin merge a main.

Publicación inmediatamente anterior: columna Sucursal en Personas, q22n7ebm5vSUCCEEDED, fuente74c4a8e/checkout2d30bc2. [Evidencia de columna](../../ftd/sucursal-en-personas.md).

## Historial de publicaciones anteriores

Publicación anterior: cambio obligatorio de contraseña con confirmación, despliegue k0scra3w05 SUCCEEDED el2026-12-23T10:35:41-05:00. Fuente funcional336796c, documentación8b7cd05.154 pruebas, tipos/build y tres rondas APPROVE WITH NITS. Flujo completo probado en AWS con fixture eliminado; clave temporal propietaria emitida, obligación required y sesión de comprobación revocada. [Evidencia actual](../verifications/clave-temporal-2026-12-23.md). La clave no se guarda en documentos.

Publicación anterior: acceso por usuario JLCHOY77 o correo, misma contraseña. Despliegue xhp9qmi265 SUCCEEDED el2026-12-23T09:37:38-05:00; fuente funcional9468539.130 pruebas locales, tres lentes APPROVE WITH NITS y comprobación real en AWS de ambas credenciales, cookies, inactividad y revocación. Cuentas ficticias eliminadas. [Evidencia anterior](../verifications/acceso-usuario-2026-12-23.md).

Clamor Conecta: ficha del PDF, permisos confidenciales por sucursal, fotos privadas PostgreSQL y respaldo/restauración manual. Región Ohio us-east-2; horario America/Panama.

## Evidencia
104 pruebas aprobadas con PostgreSQL real temporal, comprobación de tipos y compilación Amplify correctas. Revisión final APPROVE WITH NITS, sin bloqueos. Estado fuente SHA256322a01ed16f2da1ef5d3ffbf489ef6611f018cdfdda3a6f4bddbc9fd78f27413.

## Alcance aprobado
1. Guardar la versión revisada y subir el código a JLCHOY77/Clamor-conecta, excluyendo credenciales, PDF y respaldos.
2. Verificar que el entorno no requiere planes pagados y desplegar desde fuente en Amplify `clamor-conecta`, únicamente en preview/Ohio. Construir en AWS para Linux. Crear el backend PostgreSQL y aplicar las dos migraciones versionadas.
3. Configurar propietario jlg477@gmail.com y comprobar acceso, correo, permisos, foto y restauración con datos ficticios. Verificar tasas de logsHTTP cero antes de enlaces reales.
4. Entregar URL de vista previa y evidencia real. Producción permanece fuera de este alcance.

No se activa plan pagado ni se borra el sitio anterior. Si AWS exige un cambio económico o permisos diferentes, detener ese paso y comunicarlo. Las copias automáticas externas siguen pendientes de destino.

## Estado previo al despliegue — 2026-12-23
Cuenta AWS451475820770 FREE/ACTIVE,100USD de créditos. Amplify responde sin violaciones de límites Basic, backend inexistente, preview/production sin URL. Consulta de la suscripción específica de Amplify aún pendiente; el controlador de navegador no estuvo disponible. Git remoto sin ramas. Ninguna escritura cloud durante la preparación.

## Observación menor
Consultar una foto mientras se confirma la primera ficha de la persona puede requerir recargarla. No revela datos de otra sucursal.

## Autorización
El 2026-12-23 el usuario respondió «autorizado» a la publicación en GitHub y al despliegue de vista previa en Amplify, Ohio, sin cambiar el plan ni publicar producción. Aprobación final humana de la versión revisada, riesgo2 (acceso y base de datos).

## Resultado — 2026-12-23
- [x] Commits86390b3 y a963d6f publicados en [PR1](https://github.com/JLCHOY77/Clamor-conecta/pull/1), rama migracion-amplify. Sin fusionar a main.
- [x] Backend creado en Ohio. Migraciones20261223000000_clamor y20261223010000_restore_uploads aplicadas.
- [x] Despliegue de fuente `njs8qpmfvq` SUCCEEDED: [vista previa](https://preview-huw3--clamor-conecta.amplify.app). Construcción Linux y despliegue aprobados por AWS.
- [x] Correo propietario configurado y cuenta creada sin verificar artificialmente. AWS aceptó ambos envíos de correo; no equivale a confirmar recepción.
- [x] Comprobación real de sesión, PostgreSQL, RLS, bloqueo de registro público, restricción del propietario y revocación al salir. Cuenta ficticia eliminada.
- [x] Preview sin logs de acceso antes y después de los enlaces. AWS FREE/ACTIVE; producción sin despliegue activo.
- [x] Propietario confirmó ambos correos y verificó su cuenta.
- [ ] Propietario entra e inicializa el sistema; contraseña real no inspeccionada.
- [ ] Tras inicializar: recorrido en AWS de permisos positivos por sucursal, ficha, fotografía, reportes y restauración. Hasta entonces su prueba integral es local.

El primer despliegue `tjy3kair2u` aplicó migraciones pero falló por Vite importando un archivo histórico excluido. Se excluyó también Vite del paquete, manteniendo TypeScript activo. La segunda construcción pasó. Evidencia detallada en [verificación de vista previa](../verifications/preview-amplify-2026-12-23.md). No está configurado el despliegue automático desde GitHub.
