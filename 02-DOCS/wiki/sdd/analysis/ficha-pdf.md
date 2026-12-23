# Análisis de ficha PDF

Spec y plan aprobados mediante petición expresa y ejecución automática vigente. Contrato de exportación fijado antes de delegar servidor e interfaz. No requiere cambios de esquema ni guardar de nuevo la ficha.

## Correspondencia
- AC1: controles en IntakeForm y propagación de canExport desde Dashboard; pruebas Chrome.
- AC2, AC6: getIntake mantiene el límite de persona/sucursal y omite confidenciales sin permiso; la exportación añade can_export antes de consultar; pruebas PostgreSQL con roles y revocación.
- AC3, AC4: estructura común para PDF/HTML, tipografía local licenciada, imágenes, ajuste de texto y cinco líneas manuales; extracción y revisión visual de documentos ficticios.
- AC5: HTML escapado y política de contenido restrictiva; diálogo del navegador interceptado en pruebas, ninguna impresora física.
- AC7: suite combinada, tipos, build Amplify con activos locales, revisión independiente y despliegue preview.

## Separación de trabajo
Interfaz y servidor implementan un contrato congelado en archivos distintos. La integración y sus aserciones finales esperan al servidor. Cada prueba PostgreSQL usa un servidor temporal propio. Dependencias, fuentes, configuración y evidencias pertenecen a raíz.

## Supuestos y límites
Se aplica el permiso de exportación existente. La ficha exportada contiene datos guardados, no cambios sin guardar. Los nombres de archivo son genéricos. No hay réplicas del expediente real en artefactos de prueba. No se inventan contratos ni firmas. Texto fuera de la fuente PDF exige un error claro y alternativa de impresión HTML.

Fuentes Noto Sans fijadas a ffebf8c1ee449e544955a7e813c54f9b73848eac, licencia OFL incluida. Biblioteca de incrustación @pdf-lib/fontkit1.1.1. Se comprueba que las fuentes acompañen al servidor Amplify.

No se detectaron conflictos que impidan implementar; las decisiones Q1/Q2 quedan registradas para revisión posterior del propietario. Main y producción siguen fuera de alcance.
