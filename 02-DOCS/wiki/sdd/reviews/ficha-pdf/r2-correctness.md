# Revisión de corrección de la ficha PDF, ronda 2

Fuente `1a9e16a196017f8310741357f25478645d2a2387`. Base `61cd6883c8559adb105ef5c2216e453b325d7755`. Veredicto: un `should-fix` en AC3. El PDF de una sucursal válida puede descargarse como si hubiera funcionado, aunque el expediente y las cinco líneas queden fuera de la hoja.

## Cobertura de la revisión

- **AC1, AC2, AC5 y AC7.** Ejecuté las 66 pruebas del comando fijado con PostgreSQL temporal y Chrome. Revisé que la segunda descarga espera la petición y la descarga de la sucursal B, comprueba el parámetro enviado y lee el marcador de B de los bytes descargados. El mismo recorrido verifica la transición a una sucursal sin ficha, una descarga en curso que se cancela, la ventana de impresión y su reintento. Tipos y comprobación del diff pasaron. El primer intento quedó limitado por `listen EPERM` y lo repetí habilitando los puertos locales.
- **AC2.** Comparé el proyector compartido con las claves que acepta `validateGeneral`. La prueba pasó al guardar excepciones individuales sin contacto, una excepción de rol y otra individual en el mismo rol. Ambas salidas conservaron esos motivos. También revisé los casos con contacto, contacto adicional y familiar sin ninguna excepción.
- **AC2 y AC6.** Seguí la llamada de exportación y los caminos que usan la conexión de la transacción, incluidos `getIntake`, el lote de auditoría de lectura y `config`. La intercalación de la prueba guarda una ocupación nueva mientras la lectura está detenida. La exportación en curso conserva la versión previa y la siguiente devuelve la versión nueva. Revisé el rollback ante parámetros ausentes y sucursal sin ficha, la liberación de la conexión antes de preparar imágenes y la escritura del evento después de generar la salida. Pasaron autorización, revocación y exclusión de marcadores confidenciales del PDF sin permiso.
- **AC3 y AC4.** Revisé dos llamadas a `wrap` con límites distintos. Los valores del cuerpo llaman a `ensure` para cada línea y la prueba de 70 separadores en el domicilio pasó. El encabezado de cada página llama directamente a `drawText` por línea. El inspector y PyMuPDF confirman la regresión del encabezado con el nombre válido de una sucursal. El control `Central del Norte` pasó en ambas versiones, con seis páginas, identificación visible y cinco espacios para firmar.
- **AC7.** Revisé el inspector de los bytes finales y ejecuté su comprobación geométrica en un caso que pasa y uno que falla. El control tiene cinco líneas de 240 puntos dentro del papel y la candidata con separadores tiene cinco trazos, todos fuera de la hoja. PyMuPDF confirmó que en la candidata tampoco aparecen la identificación, el número de ficha ni los rótulos de los espacios manuscritos.

## Reproducción del hallazgo

Creé la sucursal mediante `branch.save`, que acepta nombres de hasta 100 caracteres y conserva los separadores interiores en `lib/server/actions.ts:82-87` y `lib/server/core.ts:23-26`. El nombre de 88 caracteres es `'Central' + '\u2028'.repeat(34) + 'Norte\nÁrea' + '\u2028'.repeat(32) + 'Final'`. Guardé una ficha ficticia de esa sucursal mediante `saveRegistration`. Solicité los formatos PDF e impresión mediante `exportIntake`, invocado por `lib/server/api.ts:52` después de identificar al usuario. Usé un administrador de prueba y una base efímera por versión.

| Versión | PDF | Texto fuera de A4 | Líneas manuales dentro | Identificación visible |
| --- | --- | --- | --- | --- |
| Base | 200, 7 páginas | 0 | 5 | Sí |
| Candidata | 200, 299 páginas | 1990 operaciones de texto | 0 | No |

La candidata asigna `y=-101.11` a Identificación. La versión imprimible respondió 200 y conservó el nombre completo en ambas versiones. La prueba existente de 70 separadores escribe en `address` en `tests/intake-export.test.mjs:122-127`. Por eso pasa al tomar el camino paginado del cuerpo. La línea 29 convierte también los separadores de `model.branch` en saltos. El encabezado repetido en `lib/server/intake-export.ts:50-56` consume la página y cada intento de abrir otra repite el mismo encabezado. La prueba aislada y los cuatro PDFs quedaron en `/private/tmp/clamor-ficha-correctness-r2.hJNiue`.

```json findings
[
  {
    "lens": "correctness",
    "severity": "should-fix",
    "file": "lib/server/intake-export.ts",
    "line": 29,
    "claim": "Los separadores Unicode del nombre de la sucursal pueden llevar el cuerpo y los cinco espacios de firma fuera de la hoja en un PDF que devuelve 200.",
    "failure_scenario": "Un administrador guarda una sucursal cuyo nombre es 'Central' + U+2028 repetido 34 veces + 'Norte' + LF + 'Área' + U+2028 repetido 32 veces + 'Final' y guarda una ficha para esa sucursal. Al descargarla, la candidata devuelve 299 páginas A4 sin identificación, número de ficha ni líneas de firma visibles. La base devuelve siete páginas con esos datos y las cinco líneas visibles. El HTML conserva el nombre en ambas versiones.",
    "evidence": "Línea 29: `const normal=(text:string)=>text.replace(/\\r\\n|[\\r\\v\\f\\u0085\\u2028\\u2029]/g,'\\n').replace(/\\t/g,'    ');`. El encabezado pasa el nombre a `wrap` en la línea 55 y dibuja cada renglón sin `ensure`. En la candidata, Identificación queda en y=-101.11 y ninguno de los cinco trazos de 240 puntos queda dentro de la hoja. PyMuPDF confirma la pérdida de texto visible.",
    "class": "IMPL",
    "criterion": "AC3"
  }
]
```
