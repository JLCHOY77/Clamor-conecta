# Vista previa Amplify — 2026-12-23

## Publicación observada
- GitHub: https://github.com/JLCHOY77/Clamor-conecta/pull/1. Fuente86390b3; corrección de empaquetado a963d6f. Rama migracion-amplify; main conserva la base anterior.
- AWS: clamor-conecta, preview, us-east-2. URL https://preview-huw3--clamor-conecta.amplify.app.
- Despliegue njs8qpmfvq SUCCEEDED, finalizado2026-12-23T08:33:08-05:00. Build Linux y publicación correctos.
- Dos migraciones aplicadas por el despliegue previo tjy3kair2u. El segundo las reconoce y omite, sin ejecutarlas otra vez.
- El primer build falló por `vite.config.ts` importando `.openai/hosting.json`, excluido por privacidad. Se excluyó también la configuración Vite del paquete. Copia local sin archivos privados aprobó build completo; segundo build AWS aprobó. TypeScript sigue habilitado.

## Pruebas reales aprobadas
1. Login HTTP200, marca Clamor Conecta, cabecera no-referrer y logo HTTP200.
2. API state sin sesión responde401.
3. API anónima niega lectura de people, photos, intakes, intake_confidential, users y user_branches con código42501.
4. Conexión TLS real a PostgreSQL: diez tablas públicas de aplicación con RLS; tablas privadas restore_uploads y restore_chunks presentes.
5. Registro público de contraseña rechazado con EMAIL_PASSWORD_SIGN_UP_DISABLED.
6. Inicio de sesión real con cuenta ficticia verificada y contraseña aleatoria mantenida solo en memoria.
7. Sesión válida llega al servidor y a PostgreSQL, pero no inicializa el sistema si no es el propietario: GET state403 y POST setup403.
8. Cuenta sin permiso de aplicación no consulta personas:403.
9. API directa autenticada rechaza confidenciales:42501.
10. Cerrar sesión invalida la cookie previa: API state401.
11. La cuenta ficticia y sus sesiones se eliminaron al finalizar. No se crearon personas ni expedientes reales.

Comprobación ejecutada desde el script temporal local `.local-tools/preview-smoke.mjs`. Credenciales temporales y sesiones solo en memoria, sin incluirlas en este informe ni en Git. No fue una prueba visual de navegador.

## Cuenta propietaria y límites
CLAMOR_OWNER_EMAIL=jlg477@gmail.com configurado únicamente en preview. Cuenta del proveedor creada, correo todavía pendiente de verificación al preparar esta evidencia. AWS aceptó resendVerificationEmail y requestPasswordReset dirigidos a /login. La aceptación no acredita recepción del correo ni que el usuario completara los enlaces.

Registros de acceso preview sin destino CloudWatch/S3 antes y después de solicitar los enlaces. Logs de base habilitados por AWS; no son logs de acceso HTTP. Producción sin despliegue activo; su valor predeterminado de acceso CloudWatch5% debe desactivarse antes de habilitar recuperación real allí.

Cuenta AWS FREE/ACTIVE verificada tras el despliegue. No se ejecutó cambio de plan. La suscripción específica de Amplify no se leyó en consola; no confundir ausencia de violaciones Basic con una consulta de suscripción.

Pendientes: el propietario verifica correo, establece contraseña e inicializa; después se verifican en AWS los permisos positivos por sucursal, foto, ficha, reportes y restauración. Esos flujos aprobaron en las104 pruebas locales, con typecheck/build y revisión APPROVE WITH NITS; no se presentan como recorridos completos ya probados en AWS. Copias automáticas externas pendientes de destino. Integración GitHub automática pendiente; este despliegue fue desde fuente con CLI de Amplify.
