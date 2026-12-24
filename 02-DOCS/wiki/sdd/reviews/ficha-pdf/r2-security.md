# Revisión ciega de seguridad y privacidad

Ficha PDF, T1, ronda 2. Fuente `1a9e16a196017f8310741357f25478645d2a2387`. Base `61cd6883c8559adb105ef5c2216e453b325d7755`. Evalué las divergencias de esa ronda contra el contrato autorizado y la especificación aprobada.

## Rutas de fallo evaluadas

- **AC1, AC2, AC6 · Petición directa sin sesión, permiso, sucursal o acceso al expediente.** Seguí la ruta dinámica hasta `lib/server/api.ts:48–52`, la identificación y carga de permisos de `lib/server/core.ts:36–57,99–106` y las validaciones de `lib/server/intakes.ts:5–22`. Las consultas nuevas de `lib/server/intake-export.ts:99–108` ocurren después de esas validaciones y usan parámetros enlazados. Las pruebas comprueban 401, 403, 400 y 404, revocación de exportación en la petición siguiente y descarga del PDF de la sucursal elegida.
- **AC2, AC6 · Mezcla de versiones entre autorización del expediente, ficha, persona y foto.** Seguí `withTransaction` desde `lib/server/intake-export.ts:99–109` hasta `db/postgres.ts:94–126,154–169`. La lectura de ficha, la lectura y auditoría confidencial, la persona y la foto usan la misma conexión y una sola versión de los datos por transacción. Si falla ese bloque se revierte y se libera la conexión. La prueba concurrente de `tests/intake-export.test.mjs:136–161` confirma que un guardado posterior no mezcla la ocupación nueva con el motivo anterior y que la siguiente exportación obtiene la versión nueva.
- **AC2, AC6 · Excepciones familiares nuevas en la salida y cruce con antecedentes.** Revisé `lib/intake-output.ts:29–51`, el catálogo cerrado de contactos y las listas separadas de excepciones en `lib/intake-validation.ts:88–104`. Las nuevas líneas toman únicamente claves familiares de `record.general.exceptions`. La sección confidencial requiere permiso independiente de lectura. Las pruebas de HTML y de texto extraído del PDF comprueban antecedentes, motivos y valores históricos ficticios presentes con autorización y ausentes sin ella. La excepción familiar general histórica se conserva en ambos formatos.
- **AC3, AC4, AC5 · Texto o imágenes de la ficha que llegan al navegador, al PDF o al sistema de archivos.** Revisé la normalización de `lib/server/intake-export.ts:29` y ambos generadores. HTML escapa etiquetas y valores y restringe scripts y estilos mediante un valor aleatorio generado para cada respuesta. Los textos de PDF pasan a la fuente embebida, y fotografía y firma se recodifican como PNG desde sus bytes. Las rutas locales corresponden a archivos de marca y fuentes definidos por el código. Las pruebas comprueban el escape de caracteres HTML, separación y paginación del texto PDF y el diálogo de impresión interceptado en Chrome.
- **AC6 · Datos que salen en caché, URL, cabeceras, errores o auditoría.** Revisé `app/components/intake-form.tsx:242–264`, `lib/server/intake-export.ts:12–14,110–126` y `lib/server/core.ts:62,88–97`. La URL contiene identificadores internos y formato. El documento se genera en memoria con nombre fijo y respuesta privada sin caché. Los metadatos específicos del evento de exportación de la línea 118 contienen identificadores, formato e indicador de inclusión confidencial. Los errores revisados devuelven mensajes controlados. No encontré patrones de credenciales en líneas añadidas del delta.

## Evidencia ejecutada

El comando de comprobación indicado, `bash /private/tmp/clamor-ficha-delta-checks.sh`, completó 66 pruebas con PostgreSQL temporal y Chrome local, sin fallos ni omisiones. También pasó la verificación de tipos. El primer intento recibió `listen EPERM` en el entorno aislado y el reintento con acceso a la interfaz local completó la comprobación. También pasó `git diff --check` entre los dos commits examinados. La evidencia se limita a los datos ficticios y al entorno local de esta revisión.

## Veredicto

La revisión ciega de seguridad y privacidad no encontró hallazgos nuevos en el delta.

```json findings
[]
```
