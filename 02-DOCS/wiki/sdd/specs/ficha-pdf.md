---
type: spec
status: shipped
branch: migracion-amplify
delivery: preview Ohio; PR1 abierta, sin merge a main
deployment: ksx9vomdwt
timestamp: 2026-12-23T20:00:00Z
approval: petición expresa y modo automático vigente; decisiones técnicas marcadas como supuestos
---
# Ficha PDF e impresión
## Problem & why
La ficha individual solo se consulta en pantalla. El propietario pide botones para descargarla en PDF o imprimir directamente y espacios subrayados para firmar a mano.
## Users & context
Administradores y usuarios con permiso de exportación, dentro de sus sucursales y acceso confidencial ya autorizados. Rama migracion-amplify y previewOhio autorizadas; no main ni producción.
## What the user can do
Seleccionar una sucursal en la ficha y usar Descargar ficha PDF o Imprimir ficha. La segunda acción abre una versión de impresión y solicita el diálogo del navegador; el usuario elige impresora o guardar como PDF.
## What result they get
Documento legible en español con identidad, fotografía si existe, datos generales, familia, antecedentes autorizados y compromisos. Cada espacio de firma tiene una línea y espacio para escritura manual, haya o no imagen de firma registrada. Los motivos de excepción se conservan sin fabricar datos ni firmas.
## What it must respect
Permisos del servidor, identidad del usuario, can_export y lectura confidencial por sucursal. No copiar antecedentes a auditoría, nombres de archivo, URLs o logs. No persistir documentos generados ni enviar datos a servicios externos. Respuestas privadas sin caché. Respetar información histórica incompleta y textos largos.
## Acceptance criteria
AC1 En Ficha de ingreso aparecen Descargar ficha PDF e Imprimir ficha. Solo se habilitan con una ficha existente, sucursal seleccionada/cargada y permiso de exportación. Cambiar sucursal o persona no exporta la anterior. Una ausencia de permiso se explica y se aplica también en servidor.
AC2 Ambos formatos contienen la misma ficha guardada de la sucursal indicada: identidad, foto, todos los campos generales pertinentes, familiares y excepciones; confidenciales solo si se permite leerlos. Conservan campos históricos con valor. Sin ficha404; parámetros/formato inválidos400; permiso403; sesión401.
AC3 PDF real descargable con tipo application/pdf. Documento A4 con marca, títulos, paginación, ajuste de textos y saltos sin truncar u ocultar contenido. Español, acentos y textos largos legibles; imagen/foto y firma se conservan. Si una fuente no puede representar un carácter, se informa y ofrece impresión sin borrar texto silenciosamente.
AC4 Las cinco firmas tienen espacio manual y línea horizontal con su etiqueta, incluso cuando tienen excepción. Si hay firma registrada se muestra sin generar otra ni afirmar que sea certificada. No se inventa un contrato ni se aceptan compromisos por los participantes.
AC5 Imprimir ficha abre una ventana con documento imprimible y solicita window.print al cargar; incluye botón para reintentar y estilos de impresión que ocultan controles. Escapa todos los datos como texto, no ejecuta contenido de campos. No imprime automáticamente en un dispositivo sin la elección del usuario.
AC6 Sesión, exportación, persona y sucursal se validan de nuevo en cada petición. Sin permiso confidencial no se incluye ningún valor ni motivo privado en PDF ni HTML. Revocación toma efecto en la siguiente petición. Auditoría de exportación con metadatos mínimos sin copiar contenido.
AC7 Pruebas de servidor con PostgreSQL, Chrome para botones/descarga/diálogo simulado, extracción y revisión visual de un PDF ficticio de varias páginas, casos de textos largos y cinco líneas. Tipos/build, revisión independiente y despliegue preview verificados; no exportar el expediente real para probar.
## How it proves it
Pruebas positivas/negativas con datos ficticios; descargar PDF, abrir con lector y renderizar páginas; inspeccionar imágenes y extracción de textos. HTML se comprueba con navegador aislado y window.print interceptado, sin enviar trabajos a una impresora.
## Goals
Obtener una ficha completa y legible para descargar o firmar en papel desde el expediente de una sucursal.
## Behaviour
Cada acción consulta de nuevo los datos y permisos guardados. La ficha permanece intacta y un error de exportación se comunica sin simular una descarga exitosa. El diálogo de impresión queda bajo control del usuario.
## Non-goals / out of scope
Réplica exacta del escaneo original, documentos rellenables, firma electrónica certificada, envío por correo, exportación masiva, cambios de roles, migraciones, impresora silenciosa y modificación de datos reales.
## Points to clarify
- [assumed] Se aplica el permiso can_export existente; los administradores conservan su excepción actual. Leer confidenciales y exportar son requisitos acumulativos.
- [assumed] Documento de los datos guardados, sin guardar cambios pendientes automáticamente; el diseño es A4 legible y usa la marca.
- [assumed] Fuentes locales incrustadas para español; impresión HTML ofrece respaldo si el PDF no puede representar caracteres fuera de la fuente disponible.
## Cost of not building it
El equipo copia datos manualmente y no dispone de una ficha preparada para firmas en papel.
## The cheapest alternative
Imprimir la pantalla actual deja secciones cerradas y controles, no entrega un PDF completo ni espacios de firma adecuados.

## Clarifications — revisión de evidencia 2026-12-23
El aviso de criterio recurrente AC2/AC3 se revisó con clarify. Se mantienen íntegros los criterios y límites aprobados; ningún permiso, requisito o escenario se excluye para aprobar. La prueba de AC2 debe asociar cada motivo con su campo y descargar contenido distinto desde ambas sucursales. AC3 debe medir texto dentro de A4 en encabezado y cuerpo, y conservar separaciones entre palabras. AC4 debe comprobar espacio libre por encima de las cinco líneas, además del trazo y la etiqueta. Las variantes incorrectas se prueban en copias temporales; geometría y render visual se complementan. Son métodos de demostración de los criterios ya aprobados.

- [assumed] Los saltos y espacios repetidos del nombre de sucursal se muestran como un espacio en el encabezado, conservando todas sus palabras y el nombre original en la base. Los párrafos de los campos mantienen sus saltos. Base: AC3 pide un encabezado legible sin ocultar contenido; no pide reproducir espacios de metadata. Revisar después, sin bloqueo en modo automático.
- Q1/Q2 previos validados: permisos acumulativos, datos guardados y A4 continúan. Fuente con respaldo de impresión validada por caso fuera del alfabeto; no se añade integración externa. Sin preguntas abiertas que cambien el alcance.
