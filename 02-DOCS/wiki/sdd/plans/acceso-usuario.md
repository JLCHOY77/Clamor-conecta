---
status: approved
branch: migracion-amplify
base: f608bc9
approval: ejecución automática vigente; requisito y usuario confirmados por el propietario
---
# Plan de acceso por usuario
## 0. Global Constraints
Ohio, preview solamente; FREE sin cambios. Amplify mantiene contraseñas/verificación/sesiones. Conservar datos y permisos; no modificar migraciones aplicadas. No acceso público a alias/correos ni registro de contraseñas. Reservar JLCHOY77 para jlg477@gmail.com usando configuración CLAMOR_OWNER_USERNAME, sin escribir datos de cuenta en una migración genérica.
## Interfaces
Entrada login: POST /api/login, JSON {identifier,password}, Origin propio. Salida genérica {ok:true} y cookie de sesión del servidor, o error genérico. Logout: POST /api/logout; revoca y limpia la sesión. No cliente que reciba el correo traducido. /api/setup y user.save mantienen contratos salvo username opcional para históricos y obligatorio al crear nuevas cuentas por la interfaz.
## T1 — Integración completa (unidad acoplada)
Responsabilidad: migración aditiva, normalización de alias, guardado de usuarios/setup/restore, rutas login/logout, formulario y pruebas. Riesgo previsto2 por autenticación y migración.
1. Añadir users.username nullable con restricción de formato e índice único lower(username); esquema Drizzle actualizado. Tabla privada de intentos solo si necesaria para limitar la nueva ruta de servidor.
2. Conservar cuenta propietaria: alias configurable antes de setup; después resolver registro activo de users. Reservar alias propietario frente a otras cuentas, mantenerlo en restauración.
3. Resolver alias en servidor y usar el flujo oficial POST /auth/sign-in/email con publishable key; cookie HttpOnly, Secure en HTTPS, Path=/, SameSite=Lax. Mantener verificación de getUser en cada operación. Copiar únicamente cookies de sesión reconocidas, no datos de proveedor. Migrar coherentemente sesiones de cliente existentes y logout, sin dejar otra identidad activa en cookie antigua.
4. Errores genéricos; limitar peticiones y tamaño, rechazar origen ajeno y cuerpos inválidos. Límites persistentes en PostgreSQL por identificador presentado normalizado (10 intentos/15min) y global (200/min), sin confiar en IP enviada por cliente. Alias y correo tienen cuotas independientes: un 429 no debe revelar su relación. Como una cuenta tiene dos identificadores, conserva un máximo combinado de20 intentos/15min. No alterar verificación criptográfica del proveedor.
5. Entrada Usuario o correo electrónico; administración separa nombre completo, nombre de acceso y correo. Mantener contraseña y recuperación actuales.
6. Pruebas significativas de rutas, persistencia, restore y cliente. Observar rojo antes de corrección; integrar suite completa y build.
Done-check: AC1-6 trazados a pruebas positivas/negativas; PostgreSQL real; nueva ruta no retorna correo/token/contraseña en JSON; cierre revoca sesión; build sin secretos.
## T2 — Revisión y publicación de vista previa
Tras T1: riesgo calculado y panel de tres lentes, hallazgos verificados, hasta3 rondas de este cambio. No reabrir la revisión anterior amplify-ingresos. GitHub PR1 continúa con el incremento, sin merge a producción. Configurar CLAMOR_OWNER_USERNAME=JLCHOY77 solo en preview y desplegar después de validación, dentro del alcance de vista previa autorizado y la corrección solicitada. Probar usuario/correo con misma contraseña mediante cuenta ficticia, eliminarla y dejar instrucciones al propietario.
## Partición
T1 es una sola unidad acoplada: sus archivos/contratos no se dividen. Responsable delegado implementa código y pruebas. Agente principal conserva documentación, verifica estado AWS de solo lectura y prepara revisión; no modifica los archivos de T1 durante la construcción. Reconciliar todo antes de publicar.
## Review Workload Forecast
Una revisión incremental respecto a f608bc9, objetivo inferior a1600 líneas/20 archivos. Riesgo2 requiere panel correctness/security/tests. Si el cambio supera el objetivo, explicar el tamaño en el registro.
## Fuentes
https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-server-side.html documenta login desde servidor y cookies. https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-config.html enumera configuraciones: no incluye login username. El SDK instalado tampoco lo expone. El alias se resuelve privadamente, sin reemplazar al proveedor.
