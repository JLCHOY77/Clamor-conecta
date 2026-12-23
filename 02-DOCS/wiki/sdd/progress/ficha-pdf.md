# Progreso de ficha PDF
Base714513f. Promoción desde FTD a ASDD por dos formatos y límite de exportación de datos privados. Petición y modo automático vigentes; spec/plan preparados antes del código.
## Decision queue
- [review-after] Q1 — can_export y permiso de lectura confidencial se aplican acumulativamente; supuesto consistente con controles existentes.
- [review-after] Q3 — nombre de sucursal compacto en encabezado, conserva palabras y valor guardado; párrafos de campos mantienen saltos.
- [review-after] Q2 — A4 con datos guardados, cinco líneas y firma existente si la hay; no réplica exacta ni contrato inventado.
## Estado
Contrato fijado. Servidor e interfaz con propiedad separada; raíz gestiona fuente local y verificación visual. Pendiente implementación y evidencia.

## Preparación T1
- spec gate: PASS. Q1/Q2 siguen como supuestos review-after en modo automático.
- Selected skills: implement, parallel, pdf. Compact rules: RED antes de código, contrato fijado antes de repartir archivos, integración conjunta, permisos de servidor, inspección visual de todas las páginas ficticias. Resolución: utilizadas; pruebas usan herramientas existentes del proyecto.
- @pdf-lib/fontkit1.1.1 instalado con versión exacta. Fuentes Noto Sans Regular/Bold y licencia OFL incluidas, origen fijado a ffebf8c1ee449e544955a7e813c54f9b73848eac.
- Amplify debe incluir fuentes y logo en el servidor; configurado trazado explícito, pendiente confirmar en build.
- Auditoría npm actual y base714513f: ambas18 alertas (7 moderadas,10 altas,1 crítica). Ninguna alerta añadida por esta dependencia. No se cambiaron las versiones preexistentes; este control no equivale a una auditoría limpia.
- PDF visual: PyMuPDF1.26.5 disponible en python3 del sistema; el runtime Python alternativo no lo incluye. No fue necesario instalar herramientas adicionales.

## Implementación y controles T1
- RED servidor: rechazo de exportación sin permiso y contenido/formato ausentes; módulo stub existente. GREEN:6 pruebas nuevas de exportación y6 de fichas existentes. RED interfaz:2 aserciones por botones/explicación ausentes; GREEN6 pruebas de componente y50 de integración.
- Suite conjunta178/178, sin omitidas; typecheck, build:amplify y diff-check correctos. Comando reproducible en la verificación. El paquete compute de Amplify contiene las dos fuentes, su licencia y el logo.
- Inspección visual: PDF ficticio7páginas y variante extensa8páginas; extracción conserva inicio/fin del texto largo, caracteres españoles, foto y firma. Cinco espacios manuales en ambos. Se corrigió antes de revisión la separación de motivo corto y línea de firma.
- Impresión: Chrome abre la ventana de la sucursal elegida, solicita print una vez y permite reintento; controles ocultos en papel. PDF producido por Chrome8páginas inspeccionado sin cortes. No se envió ningún trabajo a una impresora física.
- Privacidad: muestra PDF sin permiso confidencial6páginas extraída independientemente, sin valores, motivos ni notas históricas privadas; cinco espacios manuales conservados. HTML y PDF usan el mismo modelo autorizado. Respuestas401/403/404/400/422 cubiertas con datos ficticios.
- Riesgo calculado1. Se conserva el panel de3lentes previsto por el plan por tratarse de exportación privada. Pendiente revisión y publicación.

## Revisión y corrección T1, ronda1
Candidata61cd688. Panel3registrado en ledger.6should-fix consolidados,6confirmados,0blockers. L65-L67: motivo familiar histórico, separadores Unicode y lectura consistente. L68-L70: cobertura de líneas PDF, texto extenso y descarga completa de la segunda sucursal. Se corrigen dentro del alcance antes de publicar. Detalle en reviews/ficha-pdf.md. Estimación conjunta<=400líneas de fuente/pruebas; sin cambio del contrato humano.

Raíz proporciona inspector de los bytes PDF que lee ToUnicode, posiciones y trazos mediante pdf-lib; no usa el modelo de salida. Servidor corrige sus3casos y pruebas de documento. Raíz refuerza Chrome para descargar la sucursalB y comprobar petición y texto real. Las variantes de prueba viven en copias temporales. La segunda ronda revisará únicamente divergencia desde61cd688.

## Correcciones y controles previos a ronda2
L65-L67: RED causal reproducido antes de corregir. Excepciones familiares históricas preservadas; separadores normalizados antes de medir; captura de datos REPEATABLE READ liberada antes del render.16/16 pruebas pertinentes y luego182/182 suite conjunta,0omitidas; tipos, build Amplify y diff-check correctos.

L68-L70: el inspector lee contenido, geometría y fuentes del PDF final. Variantes aisladas sin líneas, con texto truncado o marcador privado indebido fallan en sus aserciones; el original pasa. Chrome completa descargaB y valida URL/contenido; variante que siempre pideA falla en branch_id y original50/50pasa. No cambios de aplicación requeridos por las tres brechas de cobertura.

Las páginas renderizadas del PDF normal7p, largo8p y general6p no cambian visualmente tras las correcciones. Extracción independiente sigue confirmando cinco espacios y ausencia de privados sin permiso. El caso con70separadores produce9páginas, conserva Referencia/Final y ningún texto queda fuera de A4; páginas1-3 inspeccionadas para ese caso adicional. Presupuesto de correcciones de fuente/pruebas dentro de400líneas. Pendiente paneldelta y despliegue.

## Ronda2 y corrección final
L71-L75 confirmados independientemente:1defecto de encabezado y4brechas de regresión;0blockers. Encabezado con separadores: RED texto fuera del papel, GREEN11/11 y PDF7páginas visible con nombre completo. Inspección visual de primera página y extracción de identidad/número de ficha pasan. Aserciones de espacio manuscrito, atribución familiar, separadores y selección de ambas sucursales reforzadas. Clarify conserva criterios, amplía evidencia y registra Q3 como supuesto review-after. Solo resta ronda3 sobre este delta, sin reabrir alcance.

Verificación final de fuente:183/183,0omitidas; tipos/build/diff correctos. Las cuatro variantes incorrectas nuevas fallan causalmente y original pasa. L71-L75fixed en ledger. Archivos de fuentes/logo incluidos en compute. Pendiente ronda3; cero bloqueos en cola.

## Cierre de T1
Ronda3terminada, fuente1166686;0blockers,1should-fix de regresión y1nit local confirmados. L76/L77intentional con seguimientos en review; requisitos íntegros, prueba visual/geometría de la versión pasan. APPROVE WITH NITS del cierre, informes de cada lente conservados.183/183, tipos/build correctos. Publicar misma PR1/previewOhio conforme a autorización; FREE/ACTIVE comprobado y punto anterior q22n7ebm5vSUCCEEDED.

## Publicación completada — 2026-12-23 14:26 Panamá
T1completa. Fuente11666864ffb40209af41153079e844610f456d1d, checkout15aa55247c1abf322c5ff685bba0d267d6754aeb, despliegueksx9vomdwtSUCCEEDED. PR1actualizada, rama migracion-amplify, sin merge a main. [Preview](https://preview-huw3--clamor-conecta.amplify.app). AWSFREE/ACTIVE después. Comprobación remota:HTTP200,8activosJS con ambos botones, fuentes/OFL200, exportación sin sesión401en ambos formatos. No exportación autenticada de registros reales ni impresora física; Chrome/PostgreSQL local proporcionan la prueba funcional completa. Sin cambios de código después de la revisión1166686, solo documentación.
