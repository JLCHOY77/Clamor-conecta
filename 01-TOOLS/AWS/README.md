# AWS para Clamor Conecta

Cuenta solicitada: `jlg477@gmail.com`. Región aprobada: Ohio (`us-east-2`). Horario funcional de la aplicación: `America/Panama`.

AWS CLI 2.44.7 está instalado en `.local-tools/`, fuera del seguimiento de Git. Instalador oficial de AWS, firma del paquete verificada por `pkgutil` (equipo `94KV3E626L`). No se modifica el PATH global ni la configuración de otros proyectos.

El script `aws.sh` ejecuta AWS CLI usando el perfil `clamor-conecta`, con configuración y caché temporal de acceso dentro de `.local-tools/aws/`. Sus archivos se crean con permisos privados. No guardar esa carpeta en respaldos compartidos ni copiarla a otro equipo: incluye la sesión temporal y debe regenerarse iniciando sesión allí. No introducir claves permanentes en documentación, código o comandos.

Desde la raíz del proyecto:

- `bash 01-TOOLS/AWS/aws.sh --version`: comprueba la herramienta instalada.
- `bash 01-TOOLS/AWS/aws.sh login`: inicia sesión mediante el navegador y usa credenciales temporales.
- `bash 01-TOOLS/AWS/aws.sh sts get-caller-identity`: consulta la cuenta de la sesión, sin crear recursos.
- `bash 01-TOOLS/AWS/aws.sh amplifygen3 app list`: lista aplicaciones de Amplify, sin crear recursos.

El script elimina las variables `AWS_*` heredadas del terminal y establece las de este proyecto. Los argumentos explícitos del comando todavía pueden modificar perfil, región o destino; no usar esas opciones para otra cuenta desde este script.

Antes de cualquier escritura, ejecutar la consulta de identidad y comprobar que el campo `Account` sea `451475820770`, el ID observado en la consola de la cuenta aprobada. Usar Ohio (`us-east-2`). Una consulta exitosa a otra cuenta no cumple esta verificación. La sesión hereda los permisos elegidos en AWS: se autorizó `AccountFullAccessRole`, por lo que no es una sesión restringida a lectura. No actualizar el plan de AWS, activar funciones avanzadas, publicar producción ni cambiar acceso público sin la autorización correspondiente.

## Fuentes consultadas el 2026-12-22

- Instalación: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
- Sesión temporal: https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html
- Amplify Gen 3: https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md
- Región de proyectos: https://docs.aws.amazon.com/accounts/latest/reference/project-regions.html

## Estado
AWS CLI 2.44.7 instalado. Inicio de sesión temporal aprobado el 2026-12-22; STS volvió a confirmar la cuenta `451475820770` el 2026-12-23. La sesión caduca y puede requerir renovar el login.

Tras aprobación explícita del 2026-12-23: backend PostgreSQL creado y vista previa publicada desde fuente, aplicación `clamor-conecta`, Ohio. Despliegue `njs8qpmfvq` SUCCEEDED; https://preview-huw3--clamor-conecta.amplify.app. `amplify.jsonc` configura ahora Next.js y el adaptador oficial. Cuenta AWS FREE/ACTIVE, sin cambio de plan. Producción no tiene despliegue activo. Preview no entrega logs de acceso; producción conserva CloudWatch5% predeterminado y exige corregirlo antes de habilitar recuperación real. Evidencia en `02-DOCS/wiki/sdd/verifications/preview-amplify-2026-12-23.md`.
