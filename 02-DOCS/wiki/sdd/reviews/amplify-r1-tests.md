# Revisión independiente de pruebas

Estado base `1624561f17f125b8d88a3e63f3a9f216905387d2d3d6c7c7a51ac80a43093cad` y delta final indicado para instalación y documentación. Los hashes de todos los miembros del manifiesto coinciden con el archivo de revisión.

## Registro ciego de ataques

- AC1. Separar la prueba de identidad, la ruta HTTP y las acciones de acceso, salida y recuperación en el navegador. Probar si una desconexión entre ellas podría dejar la suite verde.
- AC2. Contrastar pruebas SQL y HTTP para unicidad, concurrencia, último administrador, horarios y reportes. Verificar que las aserciones cubren el efecto persistente además del estado HTTP.
- AC3–AC5. Seguir la ficha desde el componente y el panel hasta Next, la ruta HTTP, el permiso efectivo y PostgreSQL. Buscar pruebas que solo ejerciten funciones internas, validación circular del formulario y ejemplos que no distingan fichas de dos sucursales con la misma persona.
- AC4. Contrastar la revocación en memoria con dos solicitudes HTTP bajo la misma sesión y comprobar si la suite distingue revocación, acceso por sucursal y respuesta general.
- AC6. Revisar entradas y formatos válidos, metadatos de la imagen original, sustitución fallida y límites de tamaño. Separar el límite de entrada del límite de almacenamiento.
- AC7. Seguir el respaldo a través de endpoints, fotografía, fichas y restauración en PostgreSQL vacío. Buscar una mutación que preserve el recuento de filas y cambie contenido u orden de permisos.
- AC8. Contrastar scripts de tipo-check, compilación y preparación PostgreSQL con los puntos de entrada documentados. Revisar idempotencia, reversión, región y cobertura del comando de instalación tal como se invoca.

## Resultados reproducidos

- `npm test` pasó 90 de 90 en la copia de revisión, con PostgreSQL temporal. La prueba cubre el estado base más el delta indicado del preparador local.
- Se guardó mediante `POST /api/action` una ficha sintética con cinco firmas PNG de 60.263 bytes cada una. El guardado y `GET /api/backup` respondieron 200. `general_json` tenía 402.023 caracteres. Al enviar ese respaldo, `POST /api/restore` respondió 400 con «Ficha inválido en el respaldo». La base destino quedó con cero personas. La restauración aplica un límite de 400.000 caracteres a una ficha que el mismo sistema admite y exporta.
- En una copia temporal, el cambio del nombre de despacho de `intake.save` y la sustitución de `data_json` por `{}` durante la restauración convivieron con una tercera mutación en la prueba de fotos. Las 90 pruebas siguieron pasando. El formulario envía `intake.save` a `/api/action`, mientras `tests/intakes-api.test.mjs` importa y llama `saveIntake` directamente. El escenario de restauración verifica el texto confidencial durante la descarga y solo verifica el recuento de filas tras la restauración.
- La mutación que impedía guardar el permiso confidencial sí hizo fallar la comparación del permiso incluido en la copia de integración. Se descartó como supuesto hueco. Quedan fuera de este informe la ejecución independiente de la compilación y la validación de servicios reales en AWS.

```json findings
[
  {
    "lens": "tests",
    "class": "correctness",
    "criterion": "AC7",
    "severity": "blocker",
    "file": "lib/server/files.ts",
    "line": 208,
    "claim": "Restaurar un respaldo creado por la aplicación falla cuando una ficha válida supera el límite exclusivo de la importación.",
    "failure_scenario": "Un administrador guarda por HTTP las cinco firmas PNG válidas de 60.263 bytes cada una y descarga un respaldo con general_json de 402.023 caracteres. Guardar y descargar devuelven 200. Restaurar el mismo archivo en una base inicializada sin expedientes devuelve 400 y deja cero personas.",
    "evidence": "row.general_json = JSON.stringify(await validateGeneral(jsonField(row.general_json,'Ficha',400000)));"
  },
  {
    "lens": "tests",
    "class": "test-coverage",
    "criterion": "AC3",
    "severity": "should-fix",
    "file": "tests/intakes-api.test.mjs",
    "line": 17,
    "claim": "La prueba de guardado de ficha omite el despacho HTTP que usa el formulario.",
    "failure_scenario": "Con una sesión de administrador, un expediente y una sucursal válidos, el formulario envía POST /api/action con action=intake.save. Cambiar solo el nombre reconocido en lib/server/actions.ts:13 deja ese POST sin despacho y sin guardar la ficha. La suite con ese mutante y dos más pasó 90/90.",
    "evidence": "await saveIntake(adm,{person_id:'person',branch_id:'central',general:{nationality:'Panameña'},confidential:{medical_allergies:'TEST-PRIVATE'}});"
  },
  {
    "lens": "tests",
    "class": "test-coverage",
    "criterion": "AC7",
    "severity": "should-fix",
    "file": "tests/files-postgres.test.mjs",
    "line": 111,
    "claim": "La prueba de restauración permite perder el contenido confidencial al comprobar solo que se creó una fila.",
    "failure_scenario": "El respaldo contiene personal_background con el valor Dato confidencial de prueba. Si el insert de restauración de lib/server/files.ts:293 escribe {} para la misma ficha, el conteo en destino sigue siendo uno pero el antecedente desaparece. La suite con ese mutante y dos más pasó 90/90.",
    "evidence": "assert.equal((await targetPool.query('SELECT COUNT(*)::int AS n FROM intake_confidential')).rows[0].n,1);"
  }
]
```
