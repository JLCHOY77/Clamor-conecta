# Revisión R3 de corrección

Fuente `11666864ffb40209af41153079e844610f456d1d`, base `1a9e16a196017f8310741357f25478645d2a2387`.

## Registro ciego

| Criterio | Qué se examinó | Resultado |
| --- | --- | --- |
| AC2, AC3 | Ruta de exportación, consulta de la sucursal y uso del mismo modelo en HTML y PDF. Separadores U+2028, U+0085 y tabulación vertical en el nombre. | Ambas salidas conservan las palabras del encabezado, el cuerpo y el nombre original en PostgreSQL. Al recuperar el modelo de la base, la variante volvió a dibujar texto fuera de A4 y la prueba falló. |
| AC2, AC3 | Asociación del motivo con cada campo familiar histórico y separación de palabras del domicilio en varias páginas. | Las pruebas inspeccionaron las salidas ficticias. Los motivos quedaron junto a sus campos en HTML y PDF. Las palabras separadas por 70 saltos quedaron en páginas distintas. |
| AC4 | Nuevo control geométrico de espacio libre, su lector de PDF y la función que ubica la firma registrada. | La fuente exacta pasó. La variante con texto dentro del espacio falló. La variante con la imagen de firma dentro del espacio pasó las 11 pruebas de exportación. |
| AC1, AC2, AC5 | Selección de sucursal en Chrome, URL de descarga y contenido del PDF para las dos fichas ficticias. | La primera descarga contiene el marcador A y la segunda el B. Ambas excluyen el marcador de la otra sucursal. La impresión abrió su ventana y llamó al diálogo simulado. |
| AC7 | `bash /private/tmp/clamor-ficha-delta-checks.sh` ejecuta las pruebas locales y comprueba tipos y formato del cambio. | 67 pruebas aprobadas, cero omitidas. La comprobación de tipos y `git diff --check` terminaron con código 0. La ejecución requirió permitir puertos locales de PostgreSQL y Chrome. |

Las variantes se ejecutaron en una copia temporal de la fuente exacta. Para la variante de imagen se desplazó 89 puntos hacia abajo únicamente la firma registrada. La página 4 coloca una imagen de 183.33 × 55 puntos en (44, 558.89). Su trazo ficticio entra en el área entre y=576.89 e y=612.89, encima de la línea «Firma del seminarista». La inspección del PDF verificó las posiciones a partir de las operaciones de dibujo. Los controles existentes verifican que el PDF contiene las imágenes y que hay cinco líneas. El nuevo control inspecciona el texto dentro de cada espacio.

## Veredicto

**CHANGES REQUESTED.** El hallazgo afecta la prueba geométrica de AC4. La fuente exacta pasó las comprobaciones locales. El alcance de esta revisión fue el delta, con datos ficticios y sin acceder a ningún entorno publicado.

```json findings
[
  {
    "severity": "should-fix",
    "file": "tests/intake-export.test.mjs",
    "line": 39,
    "claim": "El control geométrico del espacio para firmar admite una imagen de firma registrada superpuesta a la zona manuscrita.",
    "failure_scenario": "Con el PNG ficticio de firma registrada de la prueba, desplazar su dibujo 89 puntos hacia abajo deja parte del trazo dentro de los 36 puntos reservados encima de la línea Firma del seminarista en la página 4 → las 11 pruebas de exportación siguen aprobadas.",
    "evidence": "assert.equal(page.texts.some(text=>text.text.trim()&&text.x<line.x2&&text.x+text.width>line.x1&&text.y+text.size>line.y1-.01&&text.y<line.y1+36),false,`espacio libre de texto sobre la línea de ${label}`);",
    "class": "Comprobación geométrica incompleta",
    "lens": "correctness",
    "criterion": "AC4"
  }
]
```
