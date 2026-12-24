# Verificación de preparación — 24 de diciembre

## Aceptación final del acceso
El propietario confirmó primero «si llego el correo» y después «si logre ingresar». Con esta evidencia humana se cierra T5 del estreno. La cuenta JLCHOY77, rol administrador y cuatro sucursales ya se comprobaron mediante la sesión autorizada previa. No se atribuye al usuario una inspección adicional de sucursales que no declaró ni se afirma haber visto su contraseña. Este cierre solo modifica documentación; no cambia ni consulta registros productivos.

## Estreno productivo posterior a la aprobación
Usuario: «si, aprobado». Checkout d8fc1abe0c0c5686a9f1fca54fe42c9c65406aa2; código funcional idéntico al revisado. Deployment n38ynpiwka SUCCEEDED y activo en https://clamor-conecta.amplify.app. Backend READY; cuatro migraciones aplicadas, cero pendientes. Login y logo HTTP200; marca/no-referrer comprobados. Variables coinciden con propietario/alias aprobados. SCOPED y AWS FREE/ACTIVE conservados.

Cuenta propietaria de producción nueva, sin copiar contraseña ni sesión de preview. Evidencia previa: EmailVerified=true en el proveedor para el mismo propietario, quien confirmó su correo y autorizó el alta. Contraseña aleatoria de provisión solo en memoria, nunca impresa ni guardada. Acceso autenticado con JLCHOY77, setup existente y estado final administrador/cuatro sucursales comprobados. Logout correcto y petición posterior con esa sesión rechazada con 401.

Conteos de producción: personas0, visitas0, sucursales4, usuariosactivos1, fichas0. Preview: personas1, visitas1, sucursales4, usuariosactivos1, fichas1. Sin expedientes reales leídos ni exportados.

Actualización posterior: el usuario autorizó específicamente el ajuste HTTP/WAF con «autorizado». logs-config edit terminó correctamente; lectura posterior confirma DISABLED/0 en CloudWatch/S3 para HTTP y WAF. Los registros PostgreSQL siguen habilitados; la auditoría funcional y las reglas de firewall no se cambiaron. La solicitud del correo de contraseña para jlg477@gmail.com fue aceptada por el método oficial requestPasswordReset, con retorno a producción/login. No se obtuvo ni imprimió token o contraseña. Recepción e ingreso personal fueron confirmados posteriormente, según la aceptación final indicada arriba.

## Base observada
Commit inicial 1e28f2744f7bec92a19b173bcb1c118d756a1c7e. Árbol limpio y rama migracion-amplify alineada con origin al inicio. Sesión AWS vigente, backend READY, cuenta FREE/ACTIVE. Production: sin URL, despliegue, rama de backend ni variables. Permisos del entorno SCOPED. Registros HTTP a CloudWatch habilitados al 5%; registros PostgreSQL habilitados. Sin cambios remotos en esta preparación.

Preview tiene 1 persona, 1 visita, 4 sucursales, 1 usuario activo, 1 ficha. Consulta de conteos en transacción READ ONLY; sin leer ni descargar expedientes. No se infirió que publicar copie estos datos.

## Dependencias
Auditoría npm inicial: 44 paquetes señalados (4 críticos) en árbol completo; 18 (1 crítico) con omit=dev. Son paquetes afectados, no un número de fallos distintos ni de rutas explotables.

Mantenimiento: Next.js/eslint-config-next 16.5.3; React/react-dom/react-server-dom-webpack 19.2.9; Vite 8.4.6; actualizaciones indirectas compatibles. No cambia formularios, permisos, migraciones ni datos. Se comprobó la compatibilidad declarada por adapter-nextjs 1.1.1.

Auditoría posterior: 33 paquetes señalados (0 críticos), 13 (0 críticos) con omit=dev. No se ejecutaron pruebas de explotación. Quedan grupos que necesitan seguimiento:

| Grupo | Alcance observado y tratamiento |
|---|---|
| Better Auth y SDK AWS (4 paquetes) | Aviso sobre módulo de teléfono; la aplicación configura correo/contraseña y usa cliente/administrador del servicio gestionado, sin módulo telefónico local. No reemplazar una dependencia fijada del SDK sin validar compatibilidad con AWS. |
| ExcelJS/unzipper/uuid | La ruta de reportes crea un libro y llama writeBuffer; no importa archivos Excel o ZIP de usuarios. No aplicar la bajada sugerida a ExcelJS 1.7.0, que perdería la API actual. |
| Drizzle Kit/esbuild y auxiliares | Herramientas de esquema/compilación; no se arranca un servidor de desarrollo esbuild en producción. No aplicar el downgrade sugerido de Drizzle Kit. |
| brace-expansion | Patrón indirecto de herramientas/archivado, sin patrón de usuario conectado desde las rutas de Clamor. La versión 1.1.14 quedó en el árbol pese a npm update; requiere actualización selectiva posterior. |
| Zod | Importación propia localizada en lib/connector-errors.mts, integración de desarrollo heredada; no se usa para validar formularios de Clamor en servidor. Actualizar su versión mayor requiere una tarea acotada. |
| Otras herramientas de desarrollo | Cloudflare/Vinext y sus transitivas se conservan por estar fuera del cambio de alojamiento actual. No se ejecutan como servidor productivo Amplify. |

Estos límites son trazado estático del uso, no garantía de ausencia de fallos. La revisión independiente debe contrastarlos antes del estreno. No se declara auditoría totalmente limpia.

## Comprobaciones
- Base anterior: 183/183 pruebas; typecheck y build Amplify terminan con código 0.
- Versión actualizada: 183/183 pruebas, 0 fallos; typecheck y build:amplify, código final 0. Paquete de cómputo inspeccionado: Next.js 16.5.3 y React/react-dom 19.2.9; no se confundió con el build anterior.
- Lint global: código de salida 1; informa 374 errores y 14780 advertencias, incluyendo herramientas y código fuera del diff. No se informa como aprobado ni se silencian reglas. Ningún archivo de aplicación se modificó en este mantenimiento.
- Auditorías npm posteriores: código 1 por los avisos residuales descritos; no es un fallo de ejecución. Spec gate: PASS, cuatro puntos tipados. git diff --check: correcto.
- Cobertura porcentual: no medida; no se afirma un porcentaje a partir del número de pruebas.
- Producción: no desplegada; acceso del propietario no verificado aún.

## Calificación en Amplify
Preview publicado mediante fuente, sin cambios funcionales posteriores a la revisión: checkout deefe9da50d508a0a5a6a2457fdd00e1a55b0e1f; despliegue 5hicp1k51v SUCCEEDED. AWS volvió a instalar y compilar para Linux. HTTP 200; ocho activos JavaScript; etiquetas de descarga/impresión y clases de encabezado verificadas. Backend READY, cuatro migraciones aplicadas, cero pendientes; AWS FREE/ACTIVE después. Los cinco conteos de preview coinciden con el inventario inicial. Producción aún no tiene URL. Alcance remoto: publicación, recursos públicos, metadatos y conteos; no se prueba una nueva sesión autenticada ni exportación real del propietario.

Evidencia local temporal: `clamor-production-{npm-audit,runtime-audit,audit-after,runtime-audit-after,updated-checks,lint}` bajo `/private/tmp`, con extensiones JSON/log según corresponda. No contiene credenciales ni expedientes.
