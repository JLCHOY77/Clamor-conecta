# Ficha PDF · revisión independiente de pruebas · ronda 3

**Veredicto: CHANGES REQUESTED.** Un hallazgo de evidencia en AC4. La ficha ficticia de la candidata tiene espacio manuscrito libre en el caso medido.

**Fuente:** 11666864ffb40209af41153079e844610f456d1d. **Base:** 1a9e16a196017f8310741357f25478645d2a2387.

## Registro ciego

Revisé el contrato, la especificación aprobada y el delta ejecutable. Seguí sus importaciones y llamadores para verificar qué datos llegan a cada salida. Ejecuté el comando indicado, que comprueba la ficha con PostgreSQL temporal y Chrome. Pasaron 67 de 67 pruebas, tipos y comprobación de espacios del diff. El primer intento requirió habilitar el puerto local de PostgreSQL.

| Criterio | Ataque y resultado |
| --- | --- |
| AC1, AC2 | Seguí los marcadores de las dos fichas desde su guardado hasta la petición y los bytes descargados. La prueba de Chrome empieza a esperar la petición y la descarga antes del clic. También exige la sucursal A y la presencia exclusiva de su marcador, y hace lo mismo con B. La selección vacía y el cambio con una descarga pendiente siguen cubiertos por el mismo recorrido. |
| AC2 | Intenté hacer pasar la aserción de excepciones familiares por presencia del motivo en otra parte. En HTML se exige la etiqueta seguida de su valor. El lector del PDF obtiene ambos textos de los bytes y exige su adyacencia. Los tres casos comprueban teléfono de Madre, excepción de Padre y edad de Padre, con motivos diferentes. |
| AC3 | Seguí la compactación de la sucursal desde el modelo común hasta PDF e impresión. El caso de 88 caracteres con U+2028, U+0085 y tabulación vertical verifica las palabras, el contenido posterior y la persistencia del valor original. Para los 70 separadores del domicilio la prueba exige que ambos textos aparezcan en páginas distintas, y comprueba los límites de todo el texto. Una variante que exceptúa U+2029 de la compactación pasó 67 de 67 con las entradas existentes. La sonda complementaria sobre su salida para U+2029 quedó inconclusa y no se eleva a hallazgo. |
| AC4 | La nueva banda de 36 puntos comprueba bien rectángulos de texto, pero solo consulta textos. Seguí la imagen guardada desde la proyección compartida hasta el dibujo PDF. En una copia temporal desplacé 71 puntos solo la imagen que recibe la altura máxima de firma, dejando intactos el texto, el trazo y su etiqueta. La variante superó las aserciones funcionales de la ficha. El resultado global fue 65/67 porque la ruta de un artefacto de la copia falló después de sus aserciones, y Node contó también el fallo del grupo. El PDF ficticio restringido de ambas ejecuciones sí se guardó y pasó la función de cinco firmas. Un segundo lector renderizó la banda en la página 4. El original tiene cero píxeles oscuros y la variante 952. La imagen original está entre y=139 y y=194. La variante la desplaza a y=210–265, sobre el espacio manuscrito y=229–264. El trazo y la etiqueta permanecen. |
| AC5, AC6, AC7 | Comprobé los dos formatos en los casos del delta y que el comando ejecutó Chrome sin omisiones. Revisé que las variantes pasaran por el mismo generador y el mismo lector de bytes, sin sustituirlos por mocks. |

La revisión se limita al delta y a los llamadores directos. PostgreSQL, Chrome y todos los registros fueron locales y ficticios. Se conservó la fuente compartida. La revisión de evidencia no incluyó servicios externos ni impresión física.

[Salida exacta del comando](/private/tmp/clamor-ficha-r3-tests-check.log) · [Salida de la variante de imagen](/private/tmp/clamor-ficha-tests-r3-XemMOPd3/raster/raster.log) · [Medición con segundo lector](/private/tmp/clamor-ficha-tests-r3-XemMOPd3/raster-window.py)

```json findings
[
  {
    "severity": "should-fix",
    "file": "tests/intake-export.test.mjs",
    "line": 39,
    "claim": "La aserción de espacio manuscrito en PDF acepta que una imagen de firma registrada ocupe la banda reservada.",
    "failure_scenario": "Con el PDF general ficticio de Ana María y una firma PNG guardada, una variante descuenta 71 puntos a la coordenada vertical de la imagen de firma. La página 4 conserva el trazo y la etiqueta de Firma del seminarista, mientras la firma registrada deja 952 píxeles oscuros en la banda que el original entrega vacía. La comprobación de las cinco firmas pasa con ambas salidas.",
    "evidence": "assert.equal(page.texts.some(text=>text.text.trim()&&text.x<line.x2&&text.x+text.width>line.x1&&text.y+text.size>line.y1-.01&&text.y<line.y1+36),false,`espacio libre de texto sobre la línea de ${label}`);",
    "class": "cobertura geométrica incompleta de elementos gráficos",
    "lens": "tests",
    "criterion": "AC4"
  }
]
```
