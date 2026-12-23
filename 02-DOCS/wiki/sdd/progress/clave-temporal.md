# Progreso de contraseña temporal
Base22dca86, rama migracion-amplify. Solicitud expresa del propietario, ejecución automática vigente. Skill ASDD/implement/review aplica al cambio de acceso.
## Decision queue
- [review-after] Q1 — Confirmación mediante dos entradas de la nueva contraseña y validación adicional de la actual.
- [review-after] Q2 — Clave inicial exclusiva y aleatoria, nunca universal; obligación persistente hasta completar el cambio.
## Estado
Especificación, plan y análisis preparados. Implementación pendiente. La contraseña actual todavía no se cambió.

## Contrato externo comprobado
Antes de modificar la cuenta propietaria, prueba real en preview con cuenta ficticia: contraseña actual incorrecta400; cambio válido200, identidad/correo verificado, nueva cookie nativa con28800s, sesión anterior inválida y clave anterior rechazada401. Cuenta ficticia eliminada. El SDK/documentación coinciden con el proveedor real. Cuenta propietaria continúa verificada y su contraseña no se ha modificado todavía.

## T1 verde
140/140 pruebas en repetición exacta, tipos y build:amplify aprobados; primera ejecución tuvo desconexión durante limpieza PostgreSQL, sin fallo de los casos de cambio obligatorio.16 archivos funcionales; rojo observado en estado pre-setup403 frente200. Guards conservan marca al comenzar verificación y consultan después, para bloquear una sesión anterior en carrera con el cambio. Cookie nueva del proveedor verificada antes de borrar marca. Fuente lista para panel, aún sin emisión real.
