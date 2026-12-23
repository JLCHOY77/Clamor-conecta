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
