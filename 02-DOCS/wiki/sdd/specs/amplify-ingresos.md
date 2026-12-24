---
type: spec
status: approved
branch: migracion-amplify
timestamp: 2026-12-22T23:00:00Z
approval: decisiones del chat y orden expresa procede con la implementacion; ejecucion automatica configurada
reference: PDF Scan17-12-2026-165249.pdf y plan ftd/migracion-amplify.md
---
# Clamor Conecta en Amplify
## Problem & why
El sistema existente depende de Cloudflare y ChatGPT y su ficha no incluye el formulario de ingreso entregado. Se requiere alojamiento completo en Amplify, acceso propio y almacenamiento PostgreSQL de datos y fotos.
## Users & context
Administradores, operadores y consulta de Central, San Miguelito, Chorrera y Chiriquí; aproximadamente 150 expedientes y 10 usuarios. Nombre visible Clamor Conecta; GitHub JLCHOY77/Clamor-conecta; Ohio us-east-2, horario America/Panama.
## What the user can do
Registrar personas y visitas, completar fichas por sucursal y consultar antecedentes según autorización.
## Acceptance criteria
AC1 Entrar con correo y contraseña de una cuenta autorizada, salir y solicitar recuperación. Sin registro público de operadores. Inicialización solo para propietario configurado; no convertir al primer visitante en administrador.
AC2 Conservar creación/búsqueda de personas, cédula única normalizada, visitas, traslados, reportes, sucursales, auditoría y protección del último administrador. Reglas AC1-12 de registro.md siguen aplicando salvo arquitectura sustituida.
AC3 Completar ficha por persona y sucursal: número, fecha/hora, identificación, domicilio/contacto, nacionalidad, estado civil, estudios/trabajo, domicilio familiar, familiares (parentesco, nombre, teléfono, edad, email, ocupación), origen de referencia, atendido por, nombres y firmas de participantes/director/tutor/apoderado y sus datos de los compromisos.
AC4 Consultar antecedentes personales, pendientes, médicos, familiares y anotaciones confidenciales únicamente como administrador o responsable explícitamente autorizado para esa sucursal. Un permiso de consulta no permite escribir ni exportar. Edición confidencial inicialmente solo administrador. Secciones no autorizadas ausentes de respuestas generales y de API de datos directa. Revocación efectiva en siguiente petición. No automatizar admisiones ni clasificaciones sobre personas.
AC5 Conservar casillas originales del PDF como referencia, permitir anotaciones neutrales opcionales y no asignar una orientación sexual como delito/diagnóstico. Rótulo «sectorio» no interpretado automáticamente. Los campos adicionales no se convierten en obligatorios sin instrucción; se mantienen los requisitos esenciales ya existentes.
AC6 Fotos privadas JPG/PNG/WebP de hasta 5 MiB de entrada, recodificadas sin metadatos hasta 400 KiB y guardadas en PostgreSQL. Sustitución atómica, acceso por expediente/sucursal, sin bytes en auditoría ni listados.
AC7 Exportación manual integral para administrador y restauración validada en sistema vacío, incluyendo fotos y fichas. Ninguna copia en la misma base se anuncia como protección externa. Automatización de respaldo externo queda bloqueada hasta escoger destino; no contratar servicios para resolverlo.
AC8 Compilar para Amplify con Next.js en Node 24; migraciones versionadas, sin secretos en código/Git, sin datos reales de ejemplo. Probar antes de subir/desplegar; no cambiar a planes de pago, ni exponer datos, ni sustituir producción sin autorización del alcance final.
## What result they get
Ana se registra una vez; cada sucursal añade su ficha y cada ingreso conserva su historial. Responsable Central puede consultar el apartado confidencial de Central, no el de Chiriquí. Operador sin permiso recibe 403 al solicitarlo directamente. Administrador puede editar y queda constancia sin duplicar datos sensibles en auditoría. Las fotos se entregan solo tras autorizar la sesión.
## What it must respect
Roles Administrador/Operador/Consulta; sucursales autorizadas; marca roja/blanca/carbón; privacidad; UTC en datos y America/Panama al mostrar; ningún borrado silencioso de historial. No ampliar permisos por antigüedad o primera conexión. Amplify en Ohio, fotos PostgreSQL y consulta confidencial aprobados expresamente.
## How it proves it
Pruebas de PostgreSQL real aislado para migraciones, transacciones, unicidad, concurrencia e integridad; pruebas HTTP con identidad simulada en frontera externa y aplicación real; pruebas de permisos positivos/negativos; pruebas de compresión y restauración; typecheck, build Next/adapter y revisión independiente de tres lentes. Verificación real de sesión/preview AWS separada, nunca inferida de tests locales.
## Non-goals / out of scope
Migrar datos reales inexistentes, S3 para fotos, plan pagado, registro público, scoring de admisión, aceptación automática de compromisos legales, firma electrónica certificada, borrado del Site anterior. No subir documentos fuente ni respaldos a GitHub.
## Points to clarify / Suposiciones tomadas
- Permiso confidencial adicional por usuario y sucursal; administrador asigna. Editar confidenciales inicialmente solo admin por alcance de consulta aprobado.
- Firmas capturadas como trazos/imagen del formulario, sin afirmar validez de firma certificada ni aceptar el texto por la persona.
- Respaldos: descargar/restaurar manualmente; destino automático externo pendiente y visible como limitación.

## Behaviour
Una sesión válida recibe únicamente los datos autorizados. Una cuenta desactivada o una sucursal no asignada recibe rechazo. Guardar una ficha general no modifica antecedentes ocultos. Restaurar un respaldo deja las cuentas importadas inactivas hasta revisión administrativa.
## Cost of not building it
El formulario físico seguiría separado del registro de visitas y la aplicación dependería del alojamiento anterior, contrario a la decisión de usar Amplify y PostgreSQL.
## The cheapest alternative
Conservar la aplicación anterior y archivar formularios manualmente reduce trabajo técnico, pero no integra permisos confidenciales por sucursal ni cumple la arquitectura elegida. El alcance inicial conserva copias manuales y aplaza el destino externo automático.
## Goals
Integrar registro y formulario físico en una aplicación privada por sucursal, con almacenamiento persistente PostgreSQL y paquete desplegable en Amplify.
