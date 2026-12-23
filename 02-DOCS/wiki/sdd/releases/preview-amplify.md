# Versión preparada para vista previa

Clamor Conecta: ficha del PDF, permisos confidenciales por sucursal, fotos privadas PostgreSQL y respaldo/restauración manual. Región Ohio us-east-2; horario America/Panama.

## Evidencia
104 pruebas aprobadas con PostgreSQL real temporal, comprobación de tipos y compilación Amplify correctas. Revisión final APPROVE WITH NITS, sin bloqueos. Estado fuente SHA256322a01ed16f2da1ef5d3ffbf489ef6611f018cdfdda3a6f4bddbc9fd78f27413.

## Alcance aprobado
1. Guardar la versión revisada y subir el código a JLCHOY77/Clamor-conecta, excluyendo credenciales, PDF y respaldos.
2. Verificar que el entorno no requiere planes pagados y desplegar desde fuente en Amplify `clamor-conecta`, únicamente en preview/Ohio. Construir en AWS para Linux. Crear el backend PostgreSQL y aplicar las dos migraciones versionadas.
3. Configurar propietario jlg477@gmail.com y comprobar acceso, correo, permisos, foto y restauración con datos ficticios. Verificar tasas de logsHTTP cero antes de enlaces reales.
4. Entregar URL de vista previa y evidencia real. Producción permanece fuera de este alcance.

No se activa plan pagado ni se borra el sitio anterior. Si AWS exige un cambio económico o permisos diferentes, detener ese paso y comunicarlo. Las copias automáticas externas siguen pendientes de destino.

## Estado previo al despliegue — 2026-12-23
Cuenta AWS451475820770 FREE/ACTIVE,100USD de créditos. Amplify responde sin violaciones de límites Basic, backend inexistente, preview/production sin URL. Consulta de la suscripción específica de Amplify aún pendiente; el controlador de navegador no estuvo disponible. Git remoto sin ramas. Ninguna escritura cloud durante la preparación.

## Observación menor
Consultar una foto mientras se confirma la primera ficha de la persona puede requerir recargarla. No revela datos de otra sucursal.

## Autorización
El 2026-12-23 el usuario respondió «autorizado» a la publicación en GitHub y al despliegue de vista previa en Amplify, Ohio, sin cambiar el plan ni publicar producción. Aprobación final humana de la versión revisada, riesgo2 (acceso y base de datos).
