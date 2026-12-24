---
type: spec
status: approved
branch: migracion-amplify
timestamp: 2026-12-23T14:00:00Z
approval: solicitud expresa de usuario y contraseña, elección JLCHOY77; ejecución automática vigente
---
# Acceso por nombre de usuario
## Problem & why
La aplicación solo pide correo y contraseña. El propietario solicita también nombre de usuario y elige JLCHOY77 para su cuenta jlg477@gmail.com.
## Users & context
Las mismas cuentas autorizadas y sucursales. Vista previa Amplify en Ohio; sin cambio de plan ni publicación de producción.
## What the user can do
Entrar con nombre de usuario o correo y la misma contraseña. Administrador asigna un nombre de acceso al crear o editar usuarios. Correo conserva verificación y recuperación.
## What result they get
El formulario muestra «Usuario o correo electrónico». JLCHOY77 y jlchoy77 identifican la misma cuenta que jlg477@gmail.com. Nombre completo y nombre de acceso aparecen separados en Administración.
## What it must respect
Contraseña y verificación pertenecen al proveedor Amplify. No registro público, acceso por sucursal ni privilegios nuevos. No guardar contraseñas, exponer correo por una consulta pública de alias, verificar artificialmente correos ni perder cuentas existentes. Mantener recuperación por correo, marca y logsHTTP preview desactivados.
## Behaviour
Usuario válido y contraseña correcta producen sesión verificable por el servidor. Credenciales incorrectas, usuario desconocido y cuenta desactivada no abren acceso. Respuestas genéricas no devuelven el correo resuelto. Cierre de sesión revoca la sesión del servidor. Cuentas anteriores sin nombre siguen usando correo hasta su asignación; el alias propietario funciona también antes de inicializar.
## Acceptance criteria
AC1 Usuario o correo con contraseña en login; username sin distinguir mayúsculas y con espacios exteriores normalizados. Recuperación sigue pidiendo correo.
AC2 Nombre de acceso de3 a32 caracteres ASCII: letras, números, punto, guion o guion bajo; empieza por letra/número. Unicidad sin distinguir mayúsculas en PostgreSQL y rechazo de duplicados incluso concurrentes.
AC3 Administrador asigna/edita alias; usuarios no administradores no lo cambian. Desactivación y roles/sucursales se conservan. JLCHOY77 queda reservado a jlg477@gmail.com y el primer administrador lo conserva al inicializar.
AC4 Sin endpoint público para resolver alias a correo. El servidor verifica la contraseña en Amplify, sin almacenarla ni registrar cuerpo/respuesta secretos. Origen, tamaño/tipo de petición, cookies y limitación de intentos se comprueban. Sesión expira/sale de forma efectiva y no aumenta permisos.
AC5 Migración aditiva compatible con cuentas existentes. Exportar/restaurar conserva alias, rechaza duplicados y acepta respaldos anteriores sin el campo. Mantiene alias del administrador actual y cuentas restauradas inactivas.
AC6 Pruebas de PostgreSQL real, rutas HTTP y cliente; typecheck/build correctos. Panel independiente de tres lentes para este cambio. Verificación en preview usa cuentas ficticias que se eliminan, sin pedir contraseña al propietario.
## How it proves it
Pruebas negativas y positivas de alias, unicidad concurrente, reservas de propietario, cuentas inactivas, permisos, restauración y sesión. SDK/proveedor externo sustituido solo en fronteras de pruebas locales. Prueba final con proveedor real, usuario ficticio y cuenta autorizada en preview. Evidencia y límites en verifications/acceso-usuario-2026-12-23.md.
## Non-goals / out of scope
Cambiar proveedor, contraseña separada, registro público, cambiar plan, publicar producción, recuperar contraseña usando solo alias, aceptar compromisos por el usuario o cambiar la contraseña del propietario.
## Points to clarify / Suposiciones tomadas
- Nombre de acceso obligatorio al crear usuarios nuevos; cuentas históricas sin él conservan acceso por correo hasta asignación.
- Regla ASCII3-32 y límite de intentos como supuestos revisables; se muestran en el formulario.
## Cost of not building it
Los operadores tendrían que memorizar y usar siempre su correo, contrario al acceso solicitado.
## The cheapest alternative
Mantener solo correo no satisface el requisito. Se conserva Amplify y se añade un alias privado de cada cuenta, sin otro proveedor.
## Goals
Permitir acceso cotidiano mediante usuario y contraseña manteniendo las mismas identidades y autorizaciones.

## Clarifications
2026-12-23, revisión de evidencia AC5: «Exportar/restaurar conserva alias» exige comprobar el estado final de todas las cuentas restauradas, también cuando intercambiaron alias desde el respaldo. Se mantiene el criterio aprobado. La demostración añade un intercambio y una reasignación encadenada con PostgreSQL real; siguen rechazándose colisiones finales con el administrador protegido o cuentas cuyo alias no se restaura. No se sustituye preservación por rechazo de una copia válida.
