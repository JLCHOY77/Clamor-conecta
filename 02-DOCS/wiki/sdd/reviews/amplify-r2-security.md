# Revisión ciega de seguridad y privacidad, ronda 2

Estado `4c3dc4372375d10d92c28a7517492ad797657878c7a4f331b52ec6ae2a8f405e`. Verifiqué los 68 archivos del archivo TAR contra el manifiesto y revisé la diferencia de ronda 2. Los dos casos de la revisión que ejecuté usan datos ficticios. No se ejecutó la suite completa.

## Controles examinados

- **Entrada HTTP de restauración.** Seguí `app/api/[[...path]]/route.ts:1–4`, `lib/server/api.ts:13–15,41–42,72–75`, el contexto de autenticación y `handleRestoreUpload`. El control de origen y la sesión de usuario preceden al envío. Verifiqué con el manejador HTTP del archivo TAR, simulando las fronteras de identidad y PostgreSQL, que un operador activo con origen válido recibe una promesa rechazada con `ApiError` 403. La ruta no construye la respuesta JSON prevista. El transporte web llama `response.json()` y la prueba de cliente simula respuestas en ese formato. Las dos pruebas de cliente pasan.
- **Propietario y acceso a fragmentos.** Revisé la comprobación del administrador activo, el propietario seleccionado por ID de usuario, la consulta por ID parametrizado y el uso del reloj PostgreSQL. Los fragmentos no se devuelven al cliente. Las tablas quedan en esquema `private`, con revocación de permisos y seguridad a nivel de fila. Los tests directos cubren operador, propietario distinto, cuenta desactivada, caducidad y permisos de tabla.
- **Retención y atomicidad.** La caducidad bloquea el acceso a una carga. Los bytes se eliminan al cancelar, finalizar o al efectuar una operación autorizada después de caducar, tal como documenta el manual. Revisé la cascada, el bloqueo y la reutilización de la misma transacción por `restoreFromBytes`, que vuelve a comprobar rol, estado y destino vacío antes de escribir. El test directo fuerza el fallo de auditoría y verifica que se revierta la restauración y se conserven los fragmentos para reintentar. Los metadatos de auditoría de la restauración no incluyen bytes ni valores de fichas.
- **Acceso a fotos tras revocación.** Seguí `photo` a `personAccess`, el almacenamiento privado y los encabezados de respuesta. La prueba nueva cubre perder el rol de operador y todas las sucursales. El estado alternativo de conservar el rol y cambiar de sucursal mantiene la excepción por autoría. El manejador HTTP y las reglas del TAR devuelven 200 con foto ficticia cuando la frontera PostgreSQL simula ese estado. La ronda 1 compartía este caso residual.
- **Fichas y egreso de datos.** Seguí `getIntake` y `saveIntake` hasta el control de sucursal, los permisos confidenciales y las proyecciones de auditoría. La referencia al PDF solo añade texto estático. El límite restaurado de `general_json` sigue pasando por `validateGeneral`. La prueba HTTP cubre denegación de edición confidencial, revocación del permiso y lectura en sucursal ajena.

```json findings
[
  {
    "lens": "security",
    "severity": "should-fix",
    "class": "new",
    "criterion": "AC7",
    "file": "lib/server/api.ts",
    "line": 42,
    "claim": "La ruta de restauración fragmentada omite el manejo común de errores asíncronos y no devuelve la denegación JSON prevista.",
    "failure_scenario": "Un operador activo abre una solicitud POST del mismo origen a /api/restore-upload/start con un tamaño válido. El manejador rechaza su promesa con ApiError 403 en vez de devolver Response JSON 403. Los errores de sesión ajena, caducidad y validación del administrador también salen por esa vía, y el cliente intenta leer JSON.",
    "evidence": "if(path.startsWith('/api/restore-upload/')&&req.method==='POST')return handleRestoreUpload(req,u,path.slice('/api/restore-upload/'.length));"
  },
  {
    "lens": "security",
    "severity": "should-fix",
    "class": "prior-fix",
    "criterion": "AC6",
    "file": "lib/server/core.ts",
    "line": 93,
    "claim": "La excepción por autoría mantiene acceso a la foto de un expediente de otra sucursal si el operador conserva cualquier asignación y la persona todavía no tiene visitas.",
    "failure_scenario": "Un operador de Central crea una persona, registra una ficha Central y carga la foto antes de la primera visita. Un administrador lo reasigna exclusivamente a Chorrera sin cambiar su rol. Sin visitas ni fichas visibles en Chorrera, su siguiente consulta de la foto devuelve 200 por autoría. La misma condición residual ya existía en la ronda 1.",
    "evidence": "const creator=u.role==='operator'&&u.branch_ids.length>0?await first(\"SELECT 1 FROM audit a WHERE a.entity='people' AND a.entity_id=? AND a.action='person.create' AND a.user_id=? AND NOT EXISTS(SELECT 1 FROM visits WHERE person_id=?)\",[id,u.id,id]):null;"
  }
]
```
