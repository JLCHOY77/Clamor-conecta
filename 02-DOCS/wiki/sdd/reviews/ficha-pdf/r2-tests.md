# Ficha PDF, revisión independiente de pruebas, ronda 2

**Resultado.** Cinco correcciones propuestas. Una corresponde a un fallo de paginación que reproduce el código revisado. Cuatro corresponden a variantes incorrectas que conservan las 66 pruebas aprobadas.

Fuente `1a9e16a196017f8310741357f25478645d2a2387`. Base del cambio `61cd6883c8559adb105ef5c2216e453b325d7755`. La revisión sigue el contrato humano y los criterios AC1 a AC7. Los registros y archivos probados son ficticios. Las variantes se ejecutaron en copias temporales y el árbol compartido quedó limpio.

El comando de entrada completó **66 pruebas, cero fallos y cero omitidas**, incluyendo PostgreSQL temporal y Chrome. La comprobación de tipos y `git diff --check` también completaron. La primera ejecución se detuvo con `listen EPERM` al abrir PostgreSQL. La repetición con permiso local completó el comando. También comprobé el intervalo exacto entre base y candidata con `git diff --check`.

## Registro de ataques y correspondencia de criterios

| Criterio | Caso inspeccionado y qué puede refutarlo |
| --- | --- |
| AC1 | La prueba de Chrome comprueba botones deshabilitados antes de cargar, selección sin ficha, demora de otra sucursal, descarga cancelada al cambiar de sucursal y revocación. Revisé el estado seleccionado, el controlador de la descarga y el montaje por expediente en la interfaz. El control de permisos se prueba por interfaz y por HTTP. El cambio simultáneo de persona se trazó en el código. |
| AC2 | Las dos salidas reciben `intakeOutput` con datos de la sucursal. HTTP cubre 400, 401, 403 y 404. El control sin aislamiento repetible falla porque mezcla el valor nuevo `Docente` con el motivo antiguo. Un motivo familiar perdido falla. Un motivo con etiqueta equivocada sigue pasando. La selección B comprueba la URL y el PDF descargado. La variante que siempre descarga B al disponer de varias sucursales pasa también cuando el usuario selecciona A. |
| AC3 | Se comprueban el tipo PDF, formato A4, varias páginas, tres imágenes, la dirección completa con 18 repeticiones y el error 422 con alternativa HTML para caracteres no soportados. Los nuevos casos cubren separadores en el cuerpo. La prueba de 70 saltos acepta la unión de las palabras. Probé el mismo cambio de normalización en el encabezado y reproduje texto fuera del papel con un nombre admitido por el guardado normal de sucursales. |
| AC4 | El inspector lee los trazos del PDF, exige cinco distintos, longitud, color, ubicación en papel y correspondencia con etiqueta y leyenda. El control de longitud cero falla por la firma del seminarista. La variante que deja un texto sobre la línea de firma pasa. HTML cuenta cinco líneas y una firma registrada en el caso de prueba. |
| AC5 | Chrome abre la segunda sucursal en una ventana separada, comprueba la llamada de impresión interceptada, reintenta desde el botón y oculta controles con medio de impresión. HTML comprueba escape de texto, contenido y política de scripts. La impresión física queda bajo control del navegador. |
| AC6 | La ruta obtiene el usuario al recibir cada petición. Las consultas comprueban acceso de persona y sucursal. Los marcadores de valores y motivos se buscan en los bytes PDF con y sin permiso y también en HTML. La prueba comprueba revocación, respuestas privadas y el contenido mínimo del registro de exportación. La lectura con aislamiento repetible pasa antes y después de un guardado concurrente. |
| AC7 | Ejecuté el comando convenido con PostgreSQL y Chrome y extraje texto y coordenadas de los PDF ficticios. Los controles negativos confirmaron que tres aserciones reaccionan a pérdida de información. Las cuatro variantes que sobreviven se detallan abajo. Esta revisión ejecutó los tipos. La compilación, la revisión visual completa y el despliegue de vista previa requieren evidencia separada del comando de entrada. |

En sentido inverso, el lector nuevo de PDF comprueba texto y geometría para AC2, AC3, AC4, AC6 y AC7. Los marcadores confidenciales corresponden a AC6. Los casos de familia e intercalación corresponden a AC2. Las variantes de separadores corresponden a AC3. Las nuevas comprobaciones de Chrome corresponden a AC1, AC2 y AC7. Las pruebas de control del registro, visitas, copias, fotos y otros reportes ya estaban en el comando de integración. Sirven de cobertura de regresión para la aplicación y permanecen fuera del alcance de esta ficha.

## Evidencia reproducida

- **Encabezado fuera de página.** En PostgreSQL, la acción normal `branch.save` del administrador acepta y conserva `Rama` + 65 tabuladores verticales U+000B + `Final`, 74 caracteres frente al límite de 100. La exportación PDF auténtica produce HTTP 200, 300 páginas A4 y coloca `Final` a −47,11 puntos en la primera página. El bloque del encabezado de la línea 55 repite la altura consumida al abrir cada página. La versión base devuelve 422 y ofrece impresión para la misma entrada. HTML responde 200 con el nombre guardado. El mismo ejercicio con 68 U+2028 o U+2029 muestra `Final` a −83,11 puntos y 300 páginas en la candidata. En la base salían seis páginas con un desborde horizontal del encabezado. Revisé el guardado en `lib/server/actions.ts:82`, el límite en `lib/server/core.ts:26`, la ruta en `lib/server/api.ts:52`, la normalización y el dibujo de `lib/server/intake-export.ts:29,37,55`, y la prueba de separadores en `tests/intake-export.test.mjs:122`. [Candidata](/private/tmp/clamor-ficha-tests-r2-jfa7abgt/control.log) · [Base](/private/tmp/clamor-ficha-tests-r2-jfa7abgt/base.log)
- **Pérdida de saltos en un valor.** Quité solo U+2028 antes del ajuste del PDF. Con la dirección de la prueba, el original dibuja `Referencia` y `Final` por separado en páginas 1 y 3. La variante dibuja `ReferenciaFinal` en la página 1 y pasa las 66 pruebas. El ajuste dentro del papel sigue pasando. La prueba de los otros separadores omite U+2028. Revisé el guardado, la llamada al PDF y el lector importado de `tests/helpers/pdf-output.mjs`. [Original](/private/tmp/clamor-ficha-tests-r2-da2gct3s/unmodified.log) · [Variante](/private/tmp/clamor-ficha-tests-r2-da2gct3s/separator.log)
- **Espacio de firma inutilizable.** Cambié la reserva arriba de la línea del PDF en `lib/server/intake-export.ts:79` de `y-=49` a `y+=14`. Para la ficha de Ana María con firma registrada, la línea pasa de y=576,89 a y=639,89 y coincide con la base de `Firma registrada en la ficha`. El lector obtiene ambas coordenadas de los bytes finales. Pasan las 66 pruebas. La comprobación de la etiqueta y de la leyenda mira el área inferior. La comprobación HTML pertenece a otro renderizador. El control con un trazo de longitud cero sí falla. [Original](/private/tmp/clamor-ficha-tests-r2-da2gct3s/unmodified.log) · [Variante](/private/tmp/clamor-ficha-tests-r2-da2gct3s/signature.log) · [Control](/private/tmp/clamor-ficha-tests-r2-ui6c6pnp/empty-stroke.log)
- **Motivo familiar mal atribuido.** En la nueva rama del modelo para un familiar sin fila, hice que el motivo de teléfono mantuviera su valor con la etiqueta de edad. La ficha ficticia contiene `family.Madre.phone` y carece de contactos. El PDF original muestra `Madre · Teléfono / celular`. La variante muestra `Madre · Edad` junto al mismo motivo. PDF y HTML comparten esa proyección. Las 66 pruebas pasan. Un control que omite el motivo de teléfono sí falla. Revisé la entrada por `validateGeneral`, la proyección de `lib/intake-output.ts:37-38` y sus dos salidas en `lib/server/intake-export.ts:112,117`. [Original](/private/tmp/clamor-ficha-tests-r2-da2gct3s/unmodified.log) · [Variante](/private/tmp/clamor-ficha-tests-r2-da2gct3s/family.log) · [Control](/private/tmp/clamor-ficha-tests-r2-ui6c6pnp/lost-family.log)
- **Primera descarga con la sucursal equivocada.** Cambié el llamador `outputUrl` de `app/components/intake-form.tsx:242` para que el PDF use siempre la segunda sucursal si hay más de una. En Chrome el administrador selecciona A, con fichas guardadas en A y B, y descarga un PDF con `PDF-SUCURSAL-B`. La descarga original contiene `PDF-SUCURSAL-A`. Pasan las 66 pruebas con la variante. La primera descarga comprueba el nombre, la cabecera de archivo y el número de páginas. La comprobación nueva de URL y de contenido se ejecuta al seleccionar B. Los permisos por sucursal se respetan en el escenario porque el administrador está autorizado para ambas. [Original](/private/tmp/clamor-ficha-tests-r2-9_xj8z2r/branch-original.log) · [Variante](/private/tmp/clamor-ficha-tests-r2-9_xj8z2r/first-branch.log)
- **Control de lectura concurrente.** Con `READ COMMITTED` dentro de la misma transacción, el guardado real confirma el cambio de ocupación durante la pausa controlada. La aserción falla con `Docente\nNo dispone: Ocupación sin declarar`. La candidata con `REPEATABLE READ` conserva la versión previa completa y la petición siguiente obtiene `Docente`. [Control](/private/tmp/clamor-ficha-tests-r2-ui6c6pnp/read-committed.log)

[Reproductor local de los casos y las variantes](/private/tmp/clamor-ficha-tests-r2-probe.py)

```json findings
[
  {
    "lens": "tests",
    "severity": "should-fix",
    "file": "lib/server/intake-export.ts",
    "line": 29,
    "claim": "La normalización global crea saltos en un encabezado que se dibuja sin paginación.",
    "failure_scenario": "El administrador guarda una sucursal ficticia llamada Rama + 65 U+000B + Final y descarga una ficha existente. La candidata responde 200 con 300 páginas A4 y dibuja Final en y=-47.11 en la primera página. La base devuelve 422 y ofrece imprimir.",
    "evidence": "const normal=(text:string)=>text.replace(/\\r\\n|[\\r\\v\\f\\u0085\\u2028\\u2029]/g,'\\n').replace(/\\t/g,'    ');",
    "class": "paginación de encabezado",
    "criterion": "AC3"
  },
  {
    "lens": "tests",
    "severity": "should-fix",
    "file": "tests/intake-export.test.mjs",
    "line": 126,
    "claim": "El caso de 70 separadores comprueba dos subcadenas y acepta que el PDF las fusione.",
    "failure_scenario": "En la dirección Referencia + 70 U+2028 + Final, una variante elimina solo U+2028. El PDF pasa de dos textos en páginas 1 y 3 a ReferenciaFinal en una línea. Las 66 pruebas siguen pasando.",
    "evidence": "const text=document.text.replace(/\\s+/g,' ');for(const marker of ['Referencia','Final'])assert.ok(text.includes(marker),marker);",
    "class": "cobertura del ajuste de texto",
    "criterion": "AC3"
  },
  {
    "lens": "tests",
    "severity": "should-fix",
    "file": "tests/intake-export.test.mjs",
    "line": 33,
    "claim": "La comprobación de firmas acepta una línea que ocupa el lugar reservado para escribir.",
    "failure_scenario": "Con la firma registrada de la ficha de prueba, una variante elimina el espacio de 49 puntos y eleva el trazo 14 puntos. El PDF deja la línea en y=639.89, sobre el texto de firma registrada. Las 66 pruebas pasan.",
    "evidence": "page.texts.some(text=>text.text===label&&text.y<line.y1&&line.y1-text.y<25&&Math.abs(text.x-line.x1)<1&&",
    "class": "cobertura de espacio manuscrito",
    "criterion": "AC4"
  },
  {
    "lens": "tests",
    "severity": "should-fix",
    "file": "tests/intake-export.test.mjs",
    "line": 120,
    "claim": "La prueba conserva el motivo histórico como texto pero permite asociarlo con otro campo.",
    "failure_scenario": "En la ficha sin contactos con excepción family.Madre.phone, una variante muestra TELEFONO-HISTORICO-SIN-CONTACTO bajo Madre · Edad en el modelo de PDF y HTML. El original lo muestra bajo Madre · Teléfono / celular y las 66 pruebas pasan con ambas versiones.",
    "evidence": "for(const marker of ['TELEFONO-HISTORICO-SIN-CONTACTO','FAMILIAR-HISTORICO','EDAD-HISTORICA-SIN-CONTACTO']){assert.ok(html.includes(marker),marker+' HTML');assert.ok(document.text.includes(marker),marker+' PDF');}",
    "class": "cobertura de atribución familiar",
    "criterion": "AC2"
  },
  {
    "lens": "tests",
    "severity": "should-fix",
    "file": "tests/integration.test.mjs",
    "line": 239,
    "claim": "La prueba de Chrome verifica el contenido solo al descargar desde la segunda sucursal.",
    "failure_scenario": "El administrador selecciona A en un expediente con ficha guardada en A y B. Una variante de la interfaz descarga siempre la segunda sucursal y el primer PDF contiene PDF-SUCURSAL-B. La comprobación de B y las 66 pruebas pasan.",
    "evidence": "assert.ok(secondDocument.text.includes('PDF-SUCURSAL-B'));",
    "class": "cobertura de selección de sucursal",
    "criterion": "AC2"
  }
]
```
