# Validación independiente de seguridad y privacidad

Base a165fa3c774d530af5b22755195f6d94eeee3fcb y candidata dffd9ab15a24ac97374deff9a68e50b4e03956eb. Alcance limitado a la recuperación autorizada de la confirmación desactualizada y a las regresiones atribuibles al cambio. La corrección de L60 satisface el alcance revisado de AC4 y AC5. Sin hallazgos en esta revisión.

## Fronteras revisadas

- **Permisos y rutas de entrada.** Seguí el POST multipart desde `lib/server/api.ts:47-49` y la llamada JSON anterior desde `lib/server/api.ts:55-63` y `lib/server/actions.ts:15`. Ambos llegan a `saveRegistration`. Revisé los controles de origen, identidad y rol, la autorización de sucursal y expediente y la administración requerida antes de comparar la confirmación (`lib/server/registration.ts:69-71`). La regresión compara respuestas 403 para un operador con y sin una ficha en otra sucursal (`tests/integration.test.mjs:547-553`).
- **Forma y vigencia de la confirmación.** Revisé la lista permitida, duplicados, tipos, límites, fecha y comparación exacta de los valores y campos retirados (`lib/server/registration.ts:23-36`). El editor usa los valores originales de la persona y el mismo conjunto de campos que muestra al pedir la confirmación. La casilla se reinicia al cambiar la sucursal o los campos afectados (`app/dashboard.tsx:142-161,231-234`). La prueba en Chrome verifica el POST multipart y su respuesta exitosa (`tests/integration.test.mjs:350-389`).
- **Integridad ante dos ediciones.** Seguí la fila desde el bloqueo `FOR UPDATE` (`lib/server/intakes.ts:40-44`) hasta la comparación y las escrituras (`lib/server/registration.ts:43-91`). La transacción revierte errores (`db/postgres.ts:109-126`). La prueba guarda un nacimiento desde otra sucursal y comprueba que la confirmación anterior devuelve 409 y deja iguales la persona, las dos fichas y el conteo de auditoría. También verifica cambios de ocupación y del conjunto de campos, 400 ante confirmaciones inválidas y éxito al confirmar los datos vigentes (`tests/integration.test.mjs:579-616`). Revisé que el guard atiende también el caso con cero retiradas vigentes si la solicitud trae la confirmación anterior. La prueba de persistencia de fotos comprueba que un fallo posterior revierte persona, ficha y auditoría.
- **Privacidad y destino de los datos.** Seguí los nuevos datos desde `app/dashboard.tsx:155-163` hasta el comparador del servidor. Viajan en el cuerpo de un POST al mismo sitio. Los mensajes de error son fijos. El nuevo objeto se usa para comparar. La actualización de otras fichas sigue limitada al motivo pertinente del apartado general y la entrada específica de auditoría registra los campos afectados (`lib/server/registration.ts:77-89`). La prueba compara antecedentes confidenciales antes y después y verifica que la auditoría no copia el motivo (`tests/integration.test.mjs:540-577`). El cambio de aplicación carece de nuevos destinos de red, registros, credenciales o dependencias.

## Comprobaciones

- Ejecuté el comando entregado con Node 24, Chrome y PostgreSQL temporal en 127.0.0.1. Primer intento bloqueado al abrir el puerto local (`EPERM`). Repetición con permiso local mediante el entorno de herramientas, 168 de 168 pruebas aprobadas, cero fallidas y cero omitidas. Registro en `/private/tmp/clamor-reg-recovery-security-local.log`.
- Verifiqué el SHA de HEAD y ejecuté `git diff --check` sobre la divergencia indicada. La copia de trabajo quedó limpia.
- La suite usa identidades ficticias y sustituye la frontera del proveedor de identidad. La validación cubre el código local y las regresiones existentes. AWS, la versión desplegada y los expedientes reales quedan fuera de esta comprobación.

```json findings
[]
```
