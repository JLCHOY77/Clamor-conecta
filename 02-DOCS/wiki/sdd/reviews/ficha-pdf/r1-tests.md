# Revisión ciega de pruebas de la ficha PDF

**Estado revisado** `61cd6883c8559adb105ef5c2216e453b325d7755` sobre `714513fd3a9a29c0d3ee25e05989fcf54fa3abfc`. Revisé el contrato humano y la especificación aprobada. Guardé este registro antes de recibir conclusiones del autor.

**Resultado** Tres hallazgos que requieren reforzar las pruebas. Cada variante se ejecutó por separado en una copia temporal. Las 178 pruebas pasaron con cada variante y la evidencia independiente mostró el resultado incorrecto. La fuente original produjo los valores esperados en esos tres casos.

## Comprobaciones ejecutadas

- `bash /private/tmp/clamor-ficha-checks.sh` terminó con código 0, 178 pruebas aprobadas y cero omitidas. Pasaron PostgreSQL temporal, Chrome, TypeScript, compilación Amplify y `git diff --check`. El primer intento recibió `listen EPERM` al abrir puertos locales. La ejecución autorizada con acceso a `127.0.0.1` completó las comprobaciones. El bundle de cómputo incluyó las dos fuentes y el logo.
- Extraje texto y geometría con PyMuPDF de los PDF ficticios de 7 y 8 páginas. Rendericé sus páginas y revisé la ficha, las cinco líneas identificadas por etiqueta, la fotografía ficticia, la firma registrada y la continuación del domicilio entre las primeras dos páginas. Los campos de prueba acentuados y las notas históricas estaban presentes. El PDF ficticio sin permiso confidencial omitió los cuatro valores y motivos marcados.
- Verifiqué la rama y el commit tras las pruebas. Las variantes y sus comprobaciones adicionales quedaron en copias temporales. La validación de vista previa queda para la etapa de despliegue autorizada. Esta revisión usó datos ficticios y servicios locales.

## Ataques y mapa de evidencia

| Criterio | Entrada, comprobación y resultado |
| --- | --- |
| AC1 | Revisé el flujo desde `app/dashboard.tsx:217` hasta `app/components/intake-form.tsx:214–265`. El render inicial prueba botones deshabilitados y el aviso de permiso. Chrome comprueba carga, ficha ausente, cambio de sucursal con petición retenida, cancelación de descarga pendiente y revocación de exportación. Revisé el desmontaje por cambio de persona y el controlador de descarga. La variante que fija la sucursal PDF en A sobrevivió. |
| AC2 | Seguí el modelo compartido de ambos formatos desde `lib/server/api.ts:52` a `lib/server/intakes.ts:12–22` y `lib/intake-output.ts:14–49`. PostgreSQL cubre registro guardado, foto, familiares, excepciones, campos históricos y denegaciones 400, 403 y 404. El flujo de ruta incluye 401 para ambos formatos. Comparé los valores ficticios extraídos con los del HTML. El camino positivo en Chrome solo verifica el contenido de la sucursal B en impresión. |
| AC3 | Verifiqué PDF real, formato A4, logo, foto, firma, texto en español, paginación y rechazo 422 con alternativa de impresión para el texto `東京`. La prueba de PDF largo sobrevivió al truncado de 120 caracteres por valor. En el original, al excluir encabezados y pies de página, la extracción conserva las 18 repeticiones completas y los marcadores de inicio y fin. |
| AC4 | Contrasté las cinco firmas de `lib/intake-fields.ts:9–11` con los dos renderizadores. Las pruebas HTML cuentan cinco bloques y una firma registrada. La variante de PDF conserva las etiquetas, las imágenes y las siete páginas con cero trazos de firma. Extracción geométrica del original encontró cinco trazos de 240 puntos, cada uno seguido por su etiqueta. |
| AC5 | Revisé escape y política con nonce en el HTML. Chrome verifica una llamada a `window.print` al abrir, una llamada adicional al reintentar, controles ocultos bajo medio impresión y ventana sin `opener`. PostgreSQL verifica que el HTML denegado omite la llamada. |
| AC6 | Revisé sesión, límites de sucursal y persona, confidencialidad antes del render y metadatos de auditoría. Las pruebas prueban que los marcadores confidenciales desaparecen del modelo y del HTML, deniegan exportación tras revocar el permiso del usuario y validan una fila de auditoría sin las muestras sensibles. La extracción adicional comprueba los marcadores en los bytes del PDF de un usuario sin permiso confidencial. |
| AC7 | Revisé el comando, el helper de PostgreSQL que crea una base temporal, la prueba de Chrome y las pruebas añadidas. Ejecuté el comando y contrasté los documentos con extracción y revisión visual. Las tres variantes muestran dónde el conjunto repetible acepta un resultado contrario a la especificación. |

Mapa en sentido inverso. Las dos pruebas de `tests/intake-ui.test.mjs:45–54` sirven a AC1. El caso sin permiso y los casos HTML, PDF, permisos y caracteres de `tests/intake-export.test.mjs:15–82` sirven a AC2–AC7. El caso de Chrome de `tests/integration.test.mjs:186–273` sirve a AC1, AC2, AC5, AC6 y AC7. Las capturas y los PDF opcionales sirven a AC7. No identifiqué pruebas nuevas fuera de alcance.

## Evidencia de las variantes

- `missing-lines` elimina solo la llamada que traza la línea manual en `lib/server/intake-export.ts:77`. El extractor detecta cero líneas en el PDF de siete páginas y cinco etiquetas de espacio manuscrito. La prueba original del PDF mide el formato, el número de páginas y los objetos de imagen. El PDF base tiene cinco líneas.
- `truncated-text` recorta a 120 caracteres la entrada al ajuste de líneas en `lib/server/intake-export.ts:58`. El domicilio ficticio de la prueba pierde 17 de sus 18 repeticiones completas y el marcador `FIN-DIRECCION`. El PDF sigue siendo multipágina. La extracción del PDF base recupera las 18 repeticiones y el marcador.
- `wrong-pdf-branch` usa siempre la primera sucursal para construir la solicitud PDF en `app/components/intake-form.tsx:242`. El HTML sigue seleccionando B. Una comprobación adicional en Chrome completa la descarga después de seleccionar B y compara el parámetro de la petición. Esa comprobación pasó en el original y falló en la variante al recibir el identificador de A. El servidor busca la ficha por la sucursal del parámetro. Las dos sucursales tienen fichas distintas y están autorizadas para la cuenta ficticia de esta prueba.

Registros y PDF en `/private/tmp/clamor-ficha-tests-r1.DL6PHrJc`. El registro del comando de entrada está en `/private/tmp/clamor-ficha-tests-r1-checks.log`.

```json findings
[
  {
    "lens": "tests",
    "severity": "should-fix",
    "file": "tests/intake-export.test.mjs",
    "line": 55,
    "claim": "La prueba del PDF pasa sin comprobar que los cinco espacios de firma tengan un trazo visible.",
    "failure_scenario": "Exportar el registro ficticio de Ana María Pérez con la firma del seminarista registrada y cuatro justificaciones. Al eliminar el trazo manual del renderizador, el PDF mantiene siete páginas, sus imágenes y las cinco etiquetas, pero pasa de cinco trazos a cero y las 178 pruebas siguen aprobadas.",
    "evidence": "assert.ok(images.size>=3,'logo, fotografía y firma son imágenes incluidas en el PDF');",
    "class": "coverage",
    "criterion": "AC7"
  },
  {
    "lens": "tests",
    "severity": "should-fix",
    "file": "tests/intake-export.test.mjs",
    "line": 76,
    "claim": "La prueba del domicilio largo solo verifica un PDF multipágina y permite que su texto se trunque.",
    "failure_scenario": "Guardar el domicilio ficticio con INICIO-DIRECCION, 18 repeticiones y FIN-DIRECCION. Al recortar cada valor renderizado a 120 caracteres, el PDF conserva siete páginas, contiene una repetición completa y pierde FIN-DIRECCION. El original contiene las 18 y el marcador. Las 178 pruebas siguen aprobadas.",
    "evidence": "assert.equal(response.status,200);assert.ok((await PDFDocument.load(bytes)).getPageCount()>1);",
    "class": "coverage",
    "criterion": "AC7"
  },
  {
    "lens": "tests",
    "severity": "should-fix",
    "file": "tests/integration.test.mjs",
    "line": 221,
    "claim": "La prueba de Chrome acepta una descarga PDF que siempre usa la primera sucursal.",
    "failure_scenario": "La administradora ficticia abre la ficha de Lucía Ficha y, con PDF-SUCURSAL-A y PDF-SUCURSAL-B guardados en sucursales distintas, selecciona B y descarga. La variante solicita A y el servidor devuelve la ficha de A. La descarga que la prueba exige finalizar usa A, la de B se cancela y la impresión sí usa B, por lo que las 178 pruebas pasan. La comprobación adicional de una descarga completa en B distingue ambos casos.",
    "evidence": "assert.ok((await PDFDocument.load(bytes)).getPageCount()>1);",
    "class": "coverage",
    "criterion": "AC2"
  }
]
```
