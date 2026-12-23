# Revisión de corrección de la ficha PDF

Fuente `61cd6883c8559adb105ef5c2216e453b325d7755`, base `714513fd3a9a29c0d3ee25e05989fcf54fa3abfc`. Registro independiente. Tres correcciones pendientes. `git diff --check` pasó para el intervalo y el árbol fuente quedó limpio.

## Contrato y criterios inspeccionados

El contrato humano pide descargar o imprimir la ficha individual de su sucursal y conservar espacio para firmar en papel. La ficha completa y las excepciones justificadas anteriores a este cambio siguen siendo parte del resultado. Se mantiene el acceso por sucursal y la autorización de datos confidenciales. La revisión usó expedientes ficticios y el paquete local de Amplify. La publicación queda fuera de esta revisión.

| Criterio | Límite inspeccionado y resultado |
| --- | --- |
| AC1 | `dashboard.tsx` entrega el permiso efectivo y desmonta la ficha al cambiar de persona. `intake-form.tsx` asocia el resultado cargado con persona y sucursal, impide acciones mientras carga, trata ficha ausente y aborta descargas anteriores. Chrome pasó las transiciones entre dos sucursales con ficha y una sin ficha, el rechazo por revocación y la cancelación de la descarga demorada. |
| AC2 | La misma proyección alimenta PDF e impresión. Revisé foto, identificación, fecha, edad, campos de `intakeGroups`, contactos y alias, excepciones, legados, códigos 400/401/403/404 y asociación por sucursal. Reproduje la pérdida de una excepción individual en una ficha histórica admitida por restauración. La lectura separada de ficha y expediente permite mezclar versiones durante una actualización normal. |
| AC3 | Revisé dimensiones, margen de texto, salto de página, área de footer, etiquetas, paginación, ajuste de imágenes, fuentes locales y cierre de recursos del build. Los casos existentes pasan con español, varias páginas y caracteres no disponibles que devuelven 422 con alternativa de impresión. Un separador Unicode disponible en la fuente cambia de ancho al dibujarse y deja texto fuera de la página. |
| AC4 | Verifiqué las cinco firmas de `intakeGroups`, área inferior y etiquetas en ambas representaciones, con y sin imagen y con excepción. El caso HTML comprueba cinco líneas y una firma registrada. El caso PDF verifica imágenes incrustadas. |
| AC5 | Revisé apertura desde el clic, `window.opener`, navegación a impresión, escape de valores, imágenes preparadas localmente, controles y estilos de impresión. Chrome comprobó llamada al cargar, reintento y ocultamiento de controles con medio de impresión. |
| AC6 | Revisé autenticación por petición, selección, autorización de exportación y permiso confidencial acumulado. Las pruebas comprobaron rechazo sin permiso, éxito con permiso, salto de confidenciales sin permiso, permiso positivo, revocación, caché privada y auditoría sin valores de ficha en el caso probado. |
| AC7 | El comando inicial falló al intentar abrir `127.0.0.1` en el entorno restringido. La repetición con los permisos locales de ejecución completó 178 pruebas, incluyendo PostgreSQL temporal y Chrome, y pasaron los tipos y el build de Amplify. Verifiqué que las dos fuentes y el logo aparecen en `.amplify/compute/default/public`. La extracción y revisión visual de un PDF de extremo a extremo y el despliegue de preview quedan por verificar en esta revisión. |

## Evidencia de los casos de borde

- **Excepción familiar histórica.** `restore` usa `validateGeneral` en `lib/server/files.ts:220` sin la validación de completitud de un guardado ordinario. Un dato con `family_contacts: []` y `exceptions['family.Madre.phone'] = {kind: 'No dispone', reason: 'No conserva teléfono de la madre'}` pasó por `validateGeneral`. El modelo de salida devolvió solo `Madre / Sin registrar`. Con el mismo motivo y un contacto presente, el modelo devolvió `Madre · Teléfono / celular / No dispone: No conserva teléfono de la madre`. PDF e impresión consumen ese modelo en `lib/server/intake-export.ts:102,107`. Las pruebas nuevas en `tests/intake-export.test.mjs:26-43` cubren contacto presente y excepción del rol entero. Las reglas de guardado corriente en `lib/intake-validation.ts:128-137` no eliminan el caso de restauración.
- **PDF que recorta texto tras un separador Unicode.** `validateConfidential` permite el carácter interior en Observaciones (`lib/intake-validation.ts:9-12,77-84`). `pdfDocument` sigue su cálculo propio y entrega una línea a `page.drawText`. Las dos fuentes locales incluyen U+2028. La prueba de ancho con los mismos módulos midió `Referencia`, 70 separadores U+2028 y `Final` a 10 pt. El texto antes de dibujar mide 492,02 pt, dentro del ancho de 507,28 pt. `pdf-lib` 1.17.1 cambia U+2028 por cuatro espacios al dibujar (`node_modules/pdf-lib/cjs/api/PDFPage.js:853-858` y `node_modules/pdf-lib/cjs/utils/strings.js:33-34`), por lo que la línea mide 800,02 pt y `Final` comienza en x=821,88 pt en una página de 595,28 pt. El guard de caracteres de la línea 29 pasa y no activa la alternativa. La prueba larga de `tests/intake-export.test.mjs:73-80` usa espacios ASCII y comprueba el número de páginas.
- **Lectura de dos versiones.** `getIntake` toma `general_json` en `lib/server/intakes.ts:12-22`. El llamador consulta `people` después. La operación normal `saveRegistration` cambia persona y ficha en una sola transacción (`lib/server/registration.ts:39-43,77-80`, `lib/server/intakes.ts:63-66`). Si el guardado confirma justo entre las dos lecturas, la exportación une la ocupación nueva `Docente` al motivo anterior `No dispone: Ocupación sin declarar` por `lib/intake-output.ts:8-10,23`. La versión previa tenía solo el motivo y la nueva solo `Docente`. Ninguna validación posterior contrasta versiones. Las lecturas se ejecutan por separado en `db/postgres.ts:94-107`. Las pruebas de exportación citadas hacen cambios sucesivos. Las pruebas concurrentes existentes de guardado comprueban los invariantes de escritura.

```json findings
[
  {
    "severity": "should-fix",
    "file": "lib/intake-output.ts",
    "line": 34,
    "claim": "La salida omite motivos de excepciones históricas de campos familiares si falta la fila del contacto.",
    "failure_scenario": "Ficha histórica restaurada, family_contacts vacío y family.Madre.phone con motivo «No conserva teléfono de la madre» → PDF e impresión muestran únicamente «Madre / Sin registrar».",
    "evidence": "if(contact){",
    "class": "historical-data-loss",
    "lens": "correctness",
    "criterion": "AC2"
  },
  {
    "severity": "should-fix",
    "file": "lib/server/intake-export.ts",
    "line": 27,
    "claim": "El PDF mide separadores Unicode como caracteres de la fuente y pdf-lib los sustituye por espacios más anchos al dibujarlos.",
    "failure_scenario": "Observaciones contiene Referencia, 70 caracteres U+2028 y Final. Ambas fuentes aceptan el texto y se calcula un ancho de 492,02 pt → PDF 200 con Final comenzando en x=821,88 pt fuera de una página de 595,28 pt.",
    "evidence": "const normal=(text:string)=>text.replace(/\\r\\n?/g,'\\n').replace(/\\t/g,'    ');",
    "class": "pdf-layout",
    "lens": "correctness",
    "criterion": "AC3"
  },
  {
    "severity": "should-fix",
    "file": "lib/server/intake-export.ts",
    "line": 99,
    "claim": "La exportación lee la identidad y la ficha en momentos distintos y puede combinar dos versiones guardadas en una misma representación.",
    "failure_scenario": "La persona no tiene ocupación y la ficha contiene No dispone: Ocupación sin declarar. Tras cargar general_json y antes de leer people, un guardado concurrente registra Docente y retira el motivo en una transacción → el documento muestra Docente y el motivo de ausencia anterior.",
    "evidence": "const [person,branch,photo,settings]=await Promise.all([first('SELECT first_name,last_name,cedula,birth_date,declared_age,occupation,notes FROM people WHERE id=?',[personId]),first('SELECT name FROM branches WHERE id=?',[branchId]),first('SELECT content FROM photos WHERE person_id=?',[personId]),config()]);",
    "class": "concurrent-read-consistency",
    "lens": "correctness",
    "criterion": "AC2"
  }
]

```
