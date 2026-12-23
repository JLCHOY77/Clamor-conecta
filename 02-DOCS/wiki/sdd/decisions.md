# Decisiones
2026-12-22 — Tras completar la activación de AWS, el usuario elige «Usar Ohio (recomendado)». La región vigente pasa a `us-east-2` y sustituye `us-east-1`. Se conserva la configuración simplificada y el plan actual de la cuenta, sin activar funciones avanzadas ni pasar a pago. Horario: `America/Panama`. La consola muestra el proyecto inicial «New Project»; no se ha desplegado Clamor Conecta en AWS.

2026-12-22 — Usuario acepta Norte de Virginia (`us-east-1`) como región AWS para Clamor Conecta tras la aclaración sobre Panamá. Mantener `America/Panama` como zona horaria de la aplicación. Elección registrada en plan y puntos de entrada; no se crean recursos AWS en este paso.

2026-12-22 — Usuario solicita ECC para el proyecto y reafirma AWS Amplify como backend y base de datos. Se instala ECC local para Codex conservando RSC. Se mantiene el destino aprobado en `../ftd/migracion-amplify.md`: Amplify Gen 3, PostgreSQL administrado y Better Auth. La decisión sustituye D1/R2 y autenticación ChatGPT como arquitectura futura; la implementación existente sigue utilizándolos hasta migrar. No se despliega AWS en esta instalación.

2026-12-03 — Usuario aprueba prompt completo, configuración y plan exacto harness; solicita ejecución completa. Ejecución automática, main abierto.
2026-12-03 — Vinext/React + D1/R2 para sistema persistente publicado privado. Autenticación gestionada por proveedor, usuarios internos invitados por email y roles, sin contraseñas locales.
2026-12-03 — Primer administrador inicializado por identidad autenticada del propietario antes de compartir el Site. Copias diarias disparadas por actividad y manuales, límite de cron documentado.
2026-12-03 — Revisión9hallazgos, verificaciónindependiente ycorrecciones; ronda2APPROVE3lentes,34testsPASS. No se aplica preocupación de userMapvisitas: REFUTED, camposresponsables contienen nombres históricos deliberadamente.
2026-12-03 — Publicación pendiente: auto-review rechaza crear credencial temporal de escritura del repositorio. No se reutiliza credencial expirada ni se elude bloqueo. Se entregan artefactos locales completos antes de solicitar autorización específica.

2026-12-03 — Usuario autoriza expresamente credencial temporal de escritura, subida y publicación privada. Credencial no guardada en disco. Publicación succeeded; audiencia propietario preservada.

2026-12-22 — El usuario elige PostgreSQL para las fotografías de Clamor Conecta. Guardarlas comprimidas y privadas junto a los datos, en una tabla separada. S3 queda fuera del alcance de almacenamiento de fotos. La migración y las pruebas siguen pendientes; decisión y criterios en `../ftd/migracion-amplify.md`. Las copias de seguridad necesitan un destino separado de la base protegida.

2026-12-22 — El usuario confirma «el despliegue de la app sera desde amplify». AWS Amplify es el destino de alojamiento y despliegue de toda la aplicación, incluida interfaz y backend. GitHub conserva el código. El Mac es entorno de desarrollo, no servidor de la aplicación. Integración GitHub-Amplify y primer despliegue pendientes.

2026-12-22 — El usuario autoriza consultar la sección confidencial de la ficha PDF a administradores y responsables autorizados de cada sucursal. Mantener alcance por sucursal para estos responsables; no extender edición, exportación ni administración global con ese permiso. Decisión registrada en `../ftd/migracion-amplify.md`; implementación y pruebas pendientes.

## 23-12-2026 — cierre de revisión Amplify
APPROVE WITH NITS; L31 aparcado como mejora de concurrencia sin fuga de datos. No se abre cuarta ronda ni se cambia código para un nit. Evidencia104tests/typecheck/build se reutiliza tras cotejar68hashes. Fuente para publicación se reconstruirá en AWS Linux y excluirá herramientas/credenciales locales mediante .amplifyignore. Publicación y backend de vista previa aún no ejecutados.

## 2026-12-23 — corrección del paquete Amplify (amplify-ingresos)
Despliegue autorizado expresamente; fuente86390b3 publicada en PR1. AWS aplicó las dos migraciones y falló al compilar: `vite.config.ts(3,27): TS2307 Cannot find module './.openai/hosting.json'`. El paquete excluía la configuración privada del alojamiento anterior, pero conservaba la configuración de Vite que la importaba. Se excluye también `vite.config.ts` del paquete Amplify; el código Next.js y los permisos no cambian. En una copia con las exclusiones de despliegue, compilación Next y TypeScript pasan sin `.openai`; la copia local con dependencias enlazadas no sirve como prueba del empaquetador, que rechaza enlaces fuera del repositorio. La confirmación integral corresponde al siguiente build Linux de AWS. No se desactiva ninguna validación TypeScript.

## 2026-12-23 — acceso por nombre de usuario
El propietario confirmó recepción de los dos correos y pidió usuario/contraseña además del correo. Eligió JLCHOY77 para jlg477@gmail.com. Se conserva una cuenta y una contraseña, correo para verificación/recuperación, alias único sin distinción de mayúsculas y asignación por administrador. Ejecución automática bajo spec/plan acceso-usuario; vista previa autorizada, producción y planes fuera de alcance. AWS confirmó EmailVerified=true; settings/users/people seguían vacíos al iniciar el cambio. No hace falta repetir verificación ni pedir la contraseña.

- 2026-12-23: Acceso por usuario JLCHOY77 publicado en preview, con mismo password que correo; despliegue xhp9qmi265. Cuotas por identificador presentado10/15min y global200/min, sin exponer relación alias/correo. Restore respeta estado final de alias en transacción. Panel APPROVE WITH NITS; L40 queda como regresión permanente pendiente, código actual comprobado en esos casos. Propietario aún debe inicializar; sin cambios de plan/producción/contraseña.

## 2026-12-23 — ficha PDF e impresión
Implementación de la petición vigente bajo modo automático: formatos privados por sucursal con can_export y permiso confidencial acumulativos, A4, cinco espacios manuales y texto guardado. Sin migraciones ni modificación de datos reales. Se conserva publicación en PR1 y previewOhio autorizada; no main ni producción. Rondas1/2 verificaron6y5hallazgos respectivamente, todos corregidos; aviso de criterio repetido AC2/AC3 revisado con clarify sin debilitar requisitos. Supuesto review-after: encabezado compacta espacios del nombre de sucursal, manteniendo todas las palabras y valor en base. La evidencia geométrica se complementa con inspección visual; prueba de impresión intercepta el diálogo y no afirma una impresión física.

2026-12-23 — Ficha PDF publicada en PR1/previewOhio conforme a autorización previa; no main. Cierre APPROVE WITH NITS,183pruebas, fuente1166686, checkout15aa552, despliegueksx9vomdwtSUCCEEDED. L76/L77aceptados como seguimientos de herramientas, sin cambios de contrato. AWSFREE/ACTIVE. No se exportaron ni modificaron registros reales.
