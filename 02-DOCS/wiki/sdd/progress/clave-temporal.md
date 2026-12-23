# Progreso de contraseña temporal
Base22dca86, rama migracion-amplify. Solicitud expresa del propietario, ejecución automática vigente. Skill ASDD/implement/review aplica al cambio de acceso.
## Decision queue
- [review-after] Q1 — Confirmación mediante dos entradas de la nueva contraseña y validación adicional de la actual.
- [review-after] Q2 — Clave inicial exclusiva y aleatoria, nunca universal; obligación persistente hasta completar el cambio.
- [review-after] Q3 / L41 — Orden de login concurrente y revocación del proveedor: UNPROVEN, pendiente de evidencia específica del servicio administrado; no bloquea.
- [review-after] Q4 / L42 — Seguimiento Unicode: límite actual de128 unidades UTF-16; no se acredita AC3 para todos los puntos de código. AWS no admite configurar un máximo superior128. Se mantiene visible la limitación y se conserva el criterio.
- [review-after] Q5 / L45 — Añadir regresión permanente de restricciones HTML nativas; código actual probado con Chromium, mutantes demuestran carencia de la suite.
- [review-after] Q6 / L47 — Añadir caso permanente de múltiples cookies vivas con primera verificable; el código actual rechaza correctamente las variantes comprobadas. Déficit previo mantenido, no fallo funcional nuevo.
## Estado
Completado: despliegue final k0scra3w05 SUCCEEDED, fuente336796c/documentación8b7cd05. Smoke real completo PASS y fixture eliminado. Clave temporal propietaria emitida y acceso obligatorio comprobado; sesión de prueba revocada. El propietario debe elegir y confirmar su contraseña definitiva. Evidencia en verifications/clave-temporal-2026-12-23.md. No repetir emisión ni reabrir las3 rondas cerradas.

## Comprobación real y corrección acotada
Dos fixtures completos confirmaron bloqueo preparando/requerido y rechazo de confirmación/reutilización/actual incorrecta, pero POST válido503. Ambas cuentas y filas ficticias eliminadas. Diagnóstico directo del proveedor: token/user válidos, nueva sesión verificada, clave/sesión anteriores inválidas; Set-Cookie contiene instrucciones de borrado vacías Max-Age0 antes y después de la cookie viva. La aplicación contaba esos borrados como sesiones nuevas y rechazaba la respuesta por multiplicidad.

Se corrige solo selección de cookie y regresión fiel al contrato real; presupuesto70 líneas. Excluir únicamente borrados inequívocos, mantener rechazo de múltiples sesiones vivas, atributos inválidos e identidad incorrecta. Tercera revisión limitada a este delta. La contraseña propietaria permanece intacta; no emitir hasta smoke completo verde.

Corrección lista:2 archivos,39 líneas añadidas/3 retiradas, dentro del presupuesto. Regresión original503 y dos filtros permisivos fallan; versión correcta24/24 focalizadas y154/154 seriales. Tipos/build/diff-check correctos. No cambia identidad, contraseña, permisos ni datos del propietario.

Tercera ronda cerrada en336796c: APPROVE WITH NITS,0 blockers. L47 seguimiento de cobertura confirmado por traza; comportamiento actual correcto. Publicar la corrección y repetir smoke antes de emitir la clave real. No reabrir rondas anteriores.

Corrección de pruebas lista:117 líneas añadidas, cuatro mutantes rechazados,152/152 en ejecución serial, tipos y build aprobados. Nueva revisión limitada a pruebas; ningún cambio de producción desde54d599f.

## Panel inicial
5 observaciones →4 únicas →3 confirmadas should-fix,1 UNPROVEN,0 blockers confirmados. L43/L44 se corrigen antes de publicar; L41/L42 quedan como seguimientos explícitos. Detalle en reviews/clave-temporal.md. Máximo3 rondas, primera registrada en54d599f.

## Contrato externo comprobado
Antes de modificar la cuenta propietaria, prueba real en preview con cuenta ficticia: contraseña actual incorrecta400; cambio válido200, identidad/correo verificado, nueva cookie nativa con28800s, sesión anterior inválida y clave anterior rechazada401. Cuenta ficticia eliminada. El SDK/documentación coinciden con el proveedor real. Cuenta propietaria continúa verificada y su contraseña no se ha modificado todavía.

## T1 verde
140/140 pruebas en repetición exacta, tipos y build:amplify aprobados; primera ejecución tuvo desconexión durante limpieza PostgreSQL, sin fallo de los casos de cambio obligatorio.16 archivos funcionales; rojo observado en estado pre-setup403 frente200. Guards conservan marca al comenzar verificación y consultan después, para bloquear una sesión anterior en carrera con el cambio. Cookie nueva del proveedor verificada antes de borrar marca. Fuente lista para panel, aún sin emisión real.
