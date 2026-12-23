# Revisión de ficha PDF e impresión

## Ronda1 — fuente61cd6883c8559adb105ef5c2216e453b325d7755
Tres lentes frescas sobre base714513fd3a9a29c0d3ee25e05989fcf54fa3abfc. Recibieron contrato humano, spec, fuente fijada y comando reproducible. Riesgo calculado1, panel de3según el plan de exportación privada. Informes: [corrección](ficha-pdf/r1-correctness.md), [seguridad](ficha-pdf/r1-security.md), [pruebas](ficha-pdf/r1-tests.md).

6 reportados →6 únicos →6 confirmados por verificadores independientes. Ningún blocker,6 should-fix. Se decidió corregirlos antes de publicar; no implican nuevos permisos ni datos reales. Presupuesto estimado<=400líneas de código/pruebas, revisión siguiente solo del delta.

| Registro | Criterio | Verificación independiente | Estado al cerrar ronda1 |
| --- | --- | --- | --- |
| L65/F1 | AC2 | validateGeneral admite una excepción individual familiar histórica sin fila del contacto; la proyección pierde el motivo. Guardado normal exige completitud, restore no; fallo reproducido en modelo compartido. | Confirmado, corregir |
| L66/F2 | AC3 | U+2028 se mide con Noto pero drawText lo convierte en cuatro espacios. PDF real generado: Final queda a821,88pt en A4595,28pt; control con espacios queda visible. | Confirmado, corregir |
| L67/F3 | AC2 | Intercalación determinista en PostgreSQL con saveRegistration real: la descarga mezcla la ocupación recién confirmada con el motivo anterior. HTML200 reproducido; PDF consume las mismas lecturas. | Confirmado, corregir |
| L68/F4 | AC7 | Variante en memoria sin el drawLine de firmas conserva7páginas,3imágenes y5etiquetas; las aserciones estructurales pasan con0trazos frente a5del original. | Confirmado, reforzar prueba |
| L69/F5 | AC7 | Copia aislada limita valores a120caracteres:6pruebas exportación pasan aunque desaparezcan17repeticiones y FIN-DIRECCION. El original contiene todo. | Confirmado, reforzar prueba |
| L70/F6 | AC2 | Chrome completa PDF solo enA; paraB comprueba impresión y cancela PDF. La traza demuestra que fijarA solo en descarga no cambia las aserciones existentes. | Confirmado, reforzar prueba |

Los tres últimos son brechas de regresión: el PDF original sí tiene sus cinco trazos, el texto extenso y la descarga usa la sucursal elegida. La inspección visual cubrió el original; las nuevas pruebas deben detectar esas variantes incorrectas automáticamente.

Corrección y pruebas reprodujeron178/178, tipos y build. Seguridad hizo revisión estática y62pruebas pertinentes con PostgreSQL/Chrome, tipos y diff-check; su intento inicial del comando completo fue limitado por listen EPERM local. Los verificadores que no abrieron PostgreSQL lo declararon; sus trazas/modelos o PDF aislados fueron concluyentes. Sin bloqueos de privacidad ni acceso a expedientes reales.

## Ronda2 — fuente1a9e16a196017f8310741357f25478645d2a2387
Revisión exclusiva del delta desde61cd688. Panel3 registrado en ronda2 de3; cada lente ejecutó66/66 controles pertinentes, tipos/diff correctos. [Corrección](ficha-pdf/r2-correctness.md), [seguridad](ficha-pdf/r2-security.md), [pruebas](ficha-pdf/r2-tests.md).6 reportes →5 únicos: se unifican los dos reportes del mismo encabezado y separadores, conservando ambas lentes.0blockers. Verificación independiente confirma5should-fix.

| Registro | Hallazgo y prueba independiente | Corrección |
| --- | --- | --- |
| L71 | Nombre de sucursal con muchos separadores internos aceptado desplaza cuerpo/firmas fuera de A4; comparación real base/candidata con fixture acotado lo confirma. | Encabezado muestra espacios compactos; palabras y nombre almacenado intactos. RED geométrico antes del cambio; GREEN con U+2028/U+0085/VT. |
| L72 | Variante que elimina espacio manuscrito y superpone línea con texto pasa66/66. Original tiene63pt libres respecto del texto previo. | Aserción de región libre de texto encima de cada línea, además de etiqueta/trazo. |
| L73 | Variante asigna motivo phone a etiqueta Edad y pasa66/66; código original atribuye bien. | Comprobar pares etiqueta/motivo en PDF y HTML históricos. |
| L74 | Variante une ReferenciaFinal y pasa66/66; original los separa en páginas1/3. | Exigir dos textos independientes y continuación en otra página. |
| L75 | Variante siempre descargaB y pasa66/66; código original usa la selección. | DescargarA yB y validar URL más contenido/ausencia del otro marcador en ambos. |

L72-L75 son brechas de cobertura, no defectos observados del producto original. Verificadores trazaron SHA exacto y contrastaron las copias/logs de las variantes; no repitieron baterías amplias. El aviso de evidencia recurrente AC2/AC3 pasó por clarify: se precisan métodos de demostración sin retirar escenarios, permisos o requisitos; supuesto de encabezado compacto registrado como Q3 review-after. Pendiente comprobación final de variantes y ronda3 del delta.

## Ronda3 y cierre — fuente11666864ffb40209af41153079e844610f456d1d
Panel final3de3, delta desde1a9e16a. [Corrección](ficha-pdf/r3-correctness.md) y [pruebas](ficha-pdf/r3-tests.md) ejecutaron67/67 pertinentes, tipos/diff correctos; [seguridad](ficha-pdf/r3-security.md) fue estática y comprobó diff.3 reportados →2 únicos →2 confirmados,0blockers. Se preservan los informes ciegos: corrección/pruebas emitieron CHANGES REQUESTED por un should-fix de cobertura; según regla de gravedad del protocolo, solo blocker bloquea y should-fix admite seguimiento acordado por el autor. Cierre del autor: **APPROVE WITH NITS**, sin afirmar unanimidad.

- L76, should-fix, AC4/AC7, seguimiento aceptado: automatizar comprobación de imágenes y otros objetos dentro del espacio manuscrito del PDF. El inspector permanente comprueba texto y líneas; una variante con imagen desplazada pasa. Verificador independiente confirmó en memoria la brecha y que el generador vigente conserva71pt entre imagen y línea. La inspección visual ya exigida por AC7 se mantiene, no se reemplaza ni se rebaja AC4. Comprobación independiente adicional con PyMuPDF:7páginas,5espacios,0imágenes intersectan la banda manual de36pt (`/private/tmp/clamor-ficha-image-space-proof.json`). Código de aplicación sin defecto observado. Outcome intentional: diferido como mejora de regresión, no descartado.
- L77, nit, AC7, seguimiento aceptado: usar un directorio temporal exclusivo para evidencia opcional. La ruta fija de prueba optativa puede sobrescribir un destino local previamente enlazado; verificado estáticamente, sin reproducir la condición. La aplicación transmite PDF por HTTP y no usa dicha ruta. Outcome intentional: mejora de herramientas locales, no afecta permisos ni documento publicado.

Aviso recurrente AC4 revisado con clarify: propiedad requerida incluye área libre de texto e imágenes; la evidencia de esta versión combina prueba automática, lectura independiente de geometría y revisión visual. El seguimiento pide automatizar más de esa evidencia, sin retirar la propiedad ni inventar una garantía universal. No cuarta ronda, no cambios de código tras1166686.

Cierre conjunto contra contrato y diff714513f..1166686: AC1 controles seleccionan ficha cargada y permiso; AC2 ambos formatos derivan misma captura coherente; AC3 A4 completo con fuente local y alternativa explícita para caracteres no soportados; AC4 cinco líneas/espacios visibles y firma existente conservada; AC5 diálogo y reintento verificados en Chrome; AC6 autorización/confidencialidad/cache/auditoría en servidor; AC7 183/183 completos, tipos/build, visual y panel. Solo resta confirmar publicación preview. Sin migraciones, datos reales ni ampliación de alcance.
