# Progreso de contraseña temporal
Base22dca86, rama migracion-amplify. Solicitud expresa del propietario, ejecución automática vigente. Skill ASDD/implement/review aplica al cambio de acceso.
## Decision queue
- [review-after] Q1 — Confirmación mediante dos entradas de la nueva contraseña y validación adicional de la actual.
- [review-after] Q2 — Clave inicial exclusiva y aleatoria, nunca universal; obligación persistente hasta completar el cambio.
- [review-after] Q3 / L41 — Orden de login concurrente y revocación del proveedor: UNPROVEN, pendiente de evidencia específica del servicio administrado; no bloquea.
- [review-after] Q4 / L42 — Seguimiento Unicode: límite actual de128 unidades UTF-16; no se acredita AC3 para todos los puntos de código. AWS no admite configurar un máximo superior128. Se mantiene visible la limitación y se conserva el criterio.
- [review-after] Q5 / L45 — Añadir regresión permanente de restricciones HTML nativas; código actual probado con Chromium, mutantes demuestran carencia de la suite.
## Estado
Implementación y dos rondas de revisión completas: APPROVE WITH NITS,0 blockers. Publicación preview y smoke real siguientes. La contraseña del propietario todavía no se cambió.

Corrección de pruebas lista:117 líneas añadidas, cuatro mutantes rechazados,152/152 en ejecución serial, tipos y build aprobados. Nueva revisión limitada a pruebas; ningún cambio de producción desde54d599f.

## Panel inicial
5 observaciones →4 únicas →3 confirmadas should-fix,1 UNPROVEN,0 blockers confirmados. L43/L44 se corrigen antes de publicar; L41/L42 quedan como seguimientos explícitos. Detalle en reviews/clave-temporal.md. Máximo3 rondas, primera registrada en54d599f.

## Contrato externo comprobado
Antes de modificar la cuenta propietaria, prueba real en preview con cuenta ficticia: contraseña actual incorrecta400; cambio válido200, identidad/correo verificado, nueva cookie nativa con28800s, sesión anterior inválida y clave anterior rechazada401. Cuenta ficticia eliminada. El SDK/documentación coinciden con el proveedor real. Cuenta propietaria continúa verificada y su contraseña no se ha modificado todavía.

## T1 verde
140/140 pruebas en repetición exacta, tipos y build:amplify aprobados; primera ejecución tuvo desconexión durante limpieza PostgreSQL, sin fallo de los casos de cambio obligatorio.16 archivos funcionales; rojo observado en estado pre-setup403 frente200. Guards conservan marca al comenzar verificación y consultan después, para bloquear una sesión anterior en carrera con el cambio. Cookie nueva del proveedor verificada antes de borrar marca. Fuente lista para panel, aún sin emisión real.
