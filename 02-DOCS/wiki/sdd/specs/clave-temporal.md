---
type: spec
status: approved
branch: migracion-amplify
timestamp: 2026-12-23T15:00:00Z
approval: petición expresa de contraseña temporal con cambio y confirmación; ejecución automática vigente
---
# Contraseña temporal y cambio obligatorio
## Problem & why
El propietario pide el enlace y una contraseña inicial para entrar, y que el sistema le exija cambiarla con confirmación. Su usuario es JLCHOY77 y su correo jlg477@gmail.com.
## Users & context
Cuenta propietaria ya verificada; vista previa de Clamor Conecta en Ohio. La solicitud actual autoriza establecer una contraseña temporal para esa cuenta, sustituyendo la restricción anterior de no cambiarla. No autoriza cambios de contraseña de terceros.
## What the user can do
Entrar con su usuario o correo y la clave temporal entregada en esta conversación. Antes de usar el sistema, introducir la contraseña actual, una nueva y su confirmación.
## What result they get
Pantalla «Cambiar contraseña temporal» con «Contraseña actual», «Nueva contraseña» y «Confirmar nueva contraseña». Una coincidencia válida y una contraseña actual correcta completan el cambio y permiten continuar. La clave temporal deja de funcionar.
## What it must respect
Amplify conserva la gestión de contraseñas y sesiones. No guardar contraseñas en la base de la aplicación, archivos, documentación, Git ni registros. Clave temporal exclusiva y aleatoria. Mantener correo verificado, alias, permisos, recuperación por correo y datos existentes. Sin producción ni cambio de plan. La obligación se comprueba en servidor y no depende de ocultar botones.
## Behaviour
Mientras la contraseña temporal esté pendiente, solo se puede consultar/completar el cambio o cerrar sesión. No se permite inicializar ni consultar/modificar expedientes, fotos, reportes, usuarios o respaldos. Acceder directamente a sus rutas tampoco permite omitir el cambio. Los usuarios no marcados conservan su comportamiento. Un fallo de confirmación, clave actual, proveedor o persistencia no elimina la obligación. Al cambiar se invalidan las sesiones anteriores, y la sesión nueva solo continúa tras comprobación válida.
## Acceptance criteria
AC1 Login por usuario/correo dirige las cuentas marcadas al cambio obligatorio, incluso antes del setup del propietario; recargar o abrir la aplicación directamente mantiene la obligación.
AC2 El servidor bloquea todas las rutas de datos e inicialización mientras haya obligación. La marca está vinculada a la identidad verificada, no a un usuario/ID elegido por el navegador, y no es editable por APIs de datos/restauración.
AC3 La nueva contraseña y confirmación coinciden exactamente, tienen12–128 caracteres y difieren de la actual. La contraseña actual se valida con Amplify. Errores conservan la obligación, sin exponer contraseñas ni respuestas privadas del proveedor.
AC4 Tras éxito confirmado, clave temporal y sesiones anteriores no permiten acceder; la nueva contraseña funciona por usuario/correo. Concurrencia y reintentos no limpian la obligación antes de completar el cambio.
AC5 Cuerpo/origen/tamaño e intentos de cambio limitados; cookies privadas; sin nuevos registros públicos, permisos ni cambios a cuentas no marcadas. Preparación interrumpida queda cerrada al acceso.
AC6 Formulario real probado; rutas, PostgreSQL real, rechazo/éxito/fallos y sesión probados; tipos/build y panel de tres lentes. Verificación real en preview con cuenta ficticia eliminada.
AC7 Solo después de publicar y probar, establecer la clave temporal del propietario, comprobar que abre únicamente el cambio obligatorio y revocar la sesión de prueba. Entregar enlace, usuario y clave sin almacenarla en archivos. El propietario elige su contraseña definitiva personalmente.
## How it proves it
Pruebas positivas/negativas de servidor y del envío real del formulario, incluyendo datos/setup bloqueados, error de confirmación y proveedor, identidades distintas y concurrencia. Proveedor simulado solo en frontera local; recorrido final con proveedor real en preview, clave temporal rechazada después del cambio y sesiones anteriores inválidas. Evidencia pública sin secretos.
## Non-goals / out of scope
Panel para reiniciar contraseñas de todos los usuarios, cambiar correo/roles, eliminar verificación, contraseña compartida, pedir la nueva contraseña del propietario, publicar producción o modificar el plan. No reabrir revisiones anteriores cerradas.
## Points to clarify
- [assumed] «Confirmación» significa escribir la nueva contraseña dos veces; la pantalla también pide la actual para validar el cambio.
- [assumed] La clave temporal es exclusiva de esta cuenta y sigue obligando al cambio hasta completarlo; no se utiliza una contraseña universal.
## Goals
Permitir el primer acceso solicitado sin dejar una clave inicial reutilizable como acceso a los datos.
## Cost of not building it
El propietario seguiría dependiendo del enlace de recuperación y no obtendría el flujo inicial que solicita.
## The cheapest alternative
El formulario de recuperación existente permite elegir contraseña, pero no proporciona la clave temporal ni la obligación solicitadas.
