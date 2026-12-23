# Revisión de corrección · ronda 3

**Dictamen** — Aprobada con una observación menor. El acceso por sucursal y la restauración pasaron las comprobaciones previstas. La confirmación de la primera ficha en la sucursal autorizada puede interrumpir una lectura simultánea de la foto.

**Estado revisado** — Manifiesto SHA-256 `322a01ed16f2da1ef5d3ffbf489ef6611f018cdfdda3a6f4bddbc9fd78f27413`. Los 68 archivos coinciden con el archivo de la ronda 3. El alcance se limita a los cinco archivos modificados en el delta de 113 líneas.

## Ataques ejecutados

- `lib/server/core.ts:87–94`, `lib/server/files.ts:39–49`, `lib/server/intakes.ts:5–8,23–33` y `tests/integration.test.mjs:216–226`. Seguí la autenticación y el control de sucursal hasta la entrega de la foto. El operador puede cargar y consultar la foto sin visitas ni fichas, y también consultarla después de guardar una ficha en su sucursal. La solicitud devuelve 403 al reasignarlo a otra sucursal o al quitarle las asignaciones. Una prueba adicional con PostgreSQL confirmó la ventana entre las dos lecturas.
- `lib/server/api.ts:41–42,72–75`, `lib/server/restore-upload.ts:24–69` y `tests/integration.test.mjs:329–339`. La ruta espera la operación para devolver JSON en los errores. Confirmé 403 para operador, 200 para inicio y fragmento válidos y 400 para archivo inválido.
- `lib/server/files.ts:258–272`, `lib/restore-upload.ts:1–15` y `tests/integration.test.mjs:312–327,349–383`. El cliente de la interfaz restauró en una base nueva el respaldo descargado con marca UTF-8 inicial. Se conservaron las cinco firmas distintas, los datos confidenciales y los bytes de la foto. También revisé el rechazo previo de copias alteradas y la desactivación de las cuentas importadas.
- `tests/restore-upload-client.test.mjs:4–17` y `tests/restore-upload-server.test.mjs:22–75`. Comprobé contenido, orden y tamaño de cada fragmento de un archivo de más de 8 MiB. El servidor recibió y restauró un archivo de más de 6 MiB en PostgreSQL real. Un fragmento rechazado impidió la finalización y un fallo al restaurar revirtió las escrituras.

Pasaron 41 pruebas focalizadas de integración y de carga de respaldo, además de `npm run typecheck`, que verifica los tipos. La copia temporal de prueba usó también el archivo auxiliar `scripts/backup-verify.mjs`, idéntico al de Git y omitido del archivo de revisión. Esta comprobación focalizada no ejecutó la compilación de Amplify.

## Comprobación de concurrencia

Con un operador activo de Central, un expediente creado por ese operador, una foto existente y cero visitas o fichas, dejé que PostgreSQL devolviera cero filas de la consulta de fichas autorizadas. Pausé el retorno al llamador y guardé la primera ficha en Central por la ruta de escritura de la aplicación. Después reanudé la consulta de foto. La ronda 2 devolvió 200 antes, durante y después. La ronda 3 devolvió 200, 403 y 200 respectivamente. Tras reasignar al operador a otra sucursal, la ronda 3 devolvió el 403 esperado. La ventana afecta a solicitudes simultáneas y se resuelve al repetir la lectura.

```json findings
[
  {
    "lens": "correctness",
    "severity": "nit",
    "file": "lib/server/core.ts",
    "line": 93,
    "claim": "Guardar la primera ficha en la sucursal autorizada puede provocar un 403 transitorio al consultar la foto del mismo expediente.",
    "failure_scenario": "Un operador de Central creó el expediente y su foto y no hay visitas ni fichas. La consulta de foto lee cero fichas visibles, se confirma la primera ficha en Central y luego la consulta de autoría observa esa ficha. Ambos permisos quedan falsos para esa solicitud y la foto devuelve 403 aunque el operador conserve su asignación. Antes de confirmar la ficha y en el reintento posterior la consulta devuelve 200.",
    "evidence": "const creator=u.role==='operator'&&u.branch_ids.length>0?await first(\"SELECT 1 FROM audit a WHERE a.entity='people' AND a.entity_id=? AND a.action='person.create' AND a.user_id=? AND NOT EXISTS(SELECT 1 FROM visits WHERE person_id=?) AND NOT EXISTS(SELECT 1 FROM intakes WHERE person_id=?)\",[id,u.id,id,id]):null;"
  }
]
```
