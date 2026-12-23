# Progreso acceso por usuario
Base f608bc9, rama migracion-amplify. Requisito y JLCHOY77 confirmados por usuario.
## Decision queue
- [review-after] Q1 — Formato ASCII3-32, sin distinción de mayúsculas; ayuda visible en el formulario.
- [review-after] Q2 — Cuentas históricas sin alias mantienen acceso por correo; administrador asigna al editar.
- [review-after] L40 — Incorporar dos regresiones permanentes combinadas de restauración: titular con alias null y correspondencia por correo con ID local diferente. Código actual correcto y ambos casos comprobados independientemente.
## Estado
Especificación y plan aprobados bajo ejecución automática. Implementación publicada y comprobada en preview; falta la inicialización del propietario.

## Preparación y verificación de contexto
Spec gate PASS. Usuario JLCHOY77 confirmado expresamente. Propietario ya verificó correo; no hay inicialización ni personas en preview. T1 delegado como una sola unidad acoplada; raíz conserva documentación y comprobaciones cloud. Panel de tres lentes pendiente del diff verde.

## T1 — Código congelado para revisión
- 121/121 pruebas PASS, sin omisiones; typecheck/build:amplify/diff--check exit0.
- Rojo observado: ruta provisional501 frente200 y normalización sin recortar espacios; corrección y pruebas adicionales.
- Alias privado único, reserva de propietario, migración aditiva, gestión administrativa, respaldo histórico, cookie HttpOnly y logout legacy.
- Límites persistentes:20 intentos/cuenta/15min y200 globales/min; proveedor todavía no comprobado con las nuevas rutas en AWS.
- Evidencia temporal: /private/tmp/clamor-username-{tests,typecheck,build,status}.log.
- Riesgo previsto2; panel independiente del incremento contra f608bc9 pendiente.

## Ronda 1 — Revisión de 63cd5ee
10 observaciones de tres lentes, agrupadas en7 defectos únicos should-fix;0 blockers. Los7 confirmados independientemente antes de modificar código. Panel registrado en63cd5ee; L32–L38. Correcciones delegadas como una sola unidad; raíz conserva documentación. Evidencia en reviews/acceso-usuario.md.

Corrección prevista: aproximadamente250 líneas de código/pruebas, además de documentación. El sello no está habilitado; se conserva el SHA y un archivo del diff como referencia. La revisión de la ronda2 se limitará a lo cambiado desde63cd5ee.

F5 exige separar cuotas de alias/correo para no revelar su correspondencia por respuestas429. El plan pasa de20/cuenta a10/identificador presentado (normalizado)/15min, con200 globales/min. Mantiene la protección de intentos y el criterio AC4; sustituir la prueba que exigía una cuota compartida por comprobaciones de límites e independencia.

## Correcciones completas
Siete hallazgos corregidos,125/125 pruebas aprobadas; tipos/compilación/diff correctos. Mutaciones dirigidas F7/F8/F9 fallan y originales restaurados pasan. Incremento173 líneas funcionales/de pruebas, menor al presupuesto250. Próximo: congelar fuente y revisión2 del incremento.

## Ronda 2 y segunda corrección
Fee2f7c revisado por tres lentes. Un único should-fix confirmado L39: colisión transitoria al restaurar alias intercambiados. No hay blocker. Se mantiene AC5 y se amplía su demostración a varias cuentas; no se cambia el criterio para aprobar. Corrección delegada en restauración y su prueba, presupuesto70 líneas. Después ronda3 del incremento y publicación de preview si no hay bloqueos.

Segunda corrección verde:130/130 pruebas (segundo intento tras desconexión de limpieza PostgreSQL), tipos/compilación correctos.56 líneas funcionales/de pruebas en2 archivos, dentro del presupuesto70. Código listo para congelar y revisar como ronda3.

## Cierre de código
9468539 aprobado con observación de cobertura L40;0 blockers. Ocho hallazgos anteriores corregidos,1 seguimiento permanente. Revisión de cierre aprobada para preview. No cuarta ronda: se conserva fuente funcional revisada. Pendiente publicación y prueba real del proveedor.

## Publicación y comprobación completadas
Fuente197c178 (código9468539) publicada en PR1 y Amplify preview. Despliegue xhp9qmi265 SUCCEEDED; migración usernames aplicada, build Linux aprobado. JLCHOY77 configurado. Prueba real PASS de usuario/correo, cookies, inactividad, cambio desde sesión anterior y revocación; dos cuentas ficticias eliminadas. Cuenta FREE/ACTIVE, logsHTTP preview desactivados. Sistema sigue sin inicializar,0 personas/usuarios locales. Ver verifications/acceso-usuario-2026-12-23.md.
