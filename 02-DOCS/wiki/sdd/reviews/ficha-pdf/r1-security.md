# Revisión independiente de seguridad y privacidad

Fuente revisada `61cd6883c8559adb105ef5c2216e453b325d7755`, base `714513fd3a9a29c0d3ee25e05989fcf54fa3abfc`. Árbol `ab6ac6ecb347ed33ea5b947a51bb99199fdf8b39`. Contrasté el contrato humano y la especificación aprobada con el diff y sus llamadores. El registro se elaboró sin las conclusiones del autor.

## Cobertura inspeccionada

- **Sesión y revocación.** La ruta dinámica entrega cada solicitud a `handle`, que requiere una identidad verificada y vuelve a consultar la cuenta activa, `can_export` y las asignaciones de sucursal. Ambos formatos pasan por la misma comprobación de exportación con la excepción de administrador prevista. Trazas en `app/api/[[...path]]/route.ts:1-4`, `lib/server/api.ts:14-16,48-52`, `lib/server/auth.ts:7-18`, `lib/server/core.ts:36-51` y `lib/server/intake-export.ts:94-97`.
- **Ámbito y separación de antecedentes.** `getIntake` comprueba persona y sucursal y selecciona la ficha por el par exacto. Solo consulta la tabla confidencial cuando el permiso corresponde a esa sucursal. El modelo de salida exige además la bandera de lectura y los datos autorizados antes de construir esa sección. Los campos y motivos generales y confidenciales tienen listas de claves distintas. Ambos formatos consumen el modelo filtrado. Trazas en `lib/server/intakes.ts:5-22`, `lib/server/core.ts:56-61,99-106`, `lib/intake-validation.ts:77-103`, `lib/intake-output.ts:14-49` y `lib/server/intake-export.ts:97-107`.
- **Entradas y formatos.** Los identificadores se validan y se pasan como parámetros SQL. Los datos de la ficha se escapan en HTML y se codifican como texto en PDF. La foto y las firmas vienen de almacenamiento autorizado y se recodifican localmente como PNG con límite de píxeles. Se verificaron las restricciones de escritura y restauración de imágenes. En HTML, la política de seguridad de contenido permite únicamente la imagen incrustada y los estilos y el guion de impresión identificados con un valor aleatorio por respuesta. Trazas en `lib/server/intake-export.ts:11-29,57-62,90-109`, `lib/server/files.ts:243-264`, `lib/server/photo-processing.ts:6-26`, `lib/intake-validation.ts:41-53` y `db/postgres.ts:94-97`.
- **Destinos y retención.** El nombre de archivo es fijo. La URL lleva identificadores internos y formato. Los formatos llevan cabeceras privadas sin caché, bloquean marcos y omiten el referente. El render usa lecturas de fuentes y logo de rutas fijas y prepara el documento en memoria. El navegador libera la URL temporal de la descarga. La ventana de impresión se desvincula de su abridor. El código de exportación no envía el documento a otro servicio. Trazas en `lib/server/intake-export.ts:12-13,24,87,101,107-116`, `next.config.ts:5,10` y `app/components/intake-form.tsx:242-265`.
- **Auditoría y errores.** Tras generar el documento se graban identificadores, formato y una bandera de sección confidencial. La lectura de auditoría está reservada a administración. En errores de impresión se escapa el mensaje y se omite el guion de impresión. Los fallos imprevistos reciben un mensaje genérico. Trazas en `lib/server/intake-export.ts:107-116`, `lib/server/core.ts:62,88-97`, `lib/server/queries.ts:92-95` y `tests/intake-export.test.mjs:65-71`.

## Comprobaciones y alcance del veredicto

El comando de entrada arrancó con el aislamiento por defecto. Pasaron 53 pruebas y 16 no pudieron abrir PostgreSQL temporal por `listen EPERM` en `127.0.0.1`. Volví a ejecutar las pruebas existentes de exportación, interfaz e integración con permiso de red local. Pasaron 62 de 62, incluida la prueba con Chrome que intercepta la impresión y comprueba HTTP 401 en ambos formatos y revocación del permiso de descarga. También pasaron la comprobación de tipos y `git diff --check`.

La ausencia de valores privados se comprueba de forma directa en el HTML y en el modelo compartido que consume el PDF. La prueba del PDF restringido comprueba su generación y lectura. El conjunto de integración utiliza una identidad simulada y PostgreSQL temporal. El veredicto cubre el código revisado y las comprobaciones locales. No se accedió a la nube ni a expedientes reales.

**Veredicto:** sin hallazgos causales de seguridad o privacidad en la revisión fijada.

```json findings
[]
```
