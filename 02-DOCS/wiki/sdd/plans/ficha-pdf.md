---
status: approved
branch: migracion-amplify
execution: automatic
---
# Plan de ficha PDF
## Restricciones globales
Usar pdf-lib existente y una fuente local redistribuible con su licencia. GET /api/intake/export?person_id=&branch_id=&format=pdf|print. Reusar getIntake para límites de persona/sucursal/confidencial; can_export se comprueba antes. No cambios de datos salvo auditoría mínima. Formatos derivados de una estructura común, campos escapados en HTML, controles de impresión estáticos y CSP restrictiva. Sin migración.
## Tarea T1
Propietario servidor: lib/server/intake-export.ts, lib/intake-output.ts (estructura y renderizadores si se separan), lib/server/api.ts, tests/intake-export.test.mjs. Generar PDF y HTML, permisos, auditoría y regresiones. Fuente/fotos locales incluidas en build. Primero RED de la nueva ruta o función stub, luego GREEN.
Propietario interfaz: app/components/intake-form.tsx, app/dashboard.tsx, tests/integration.test.mjs y tests/intake-ui.test.mjs. Botones y prueba Chrome; no modificar generadores, dependencias ni pruebas del otro propietario. Contrato ya fijado arriba, disabled hasta record.id y canExport.
Propietario raíz: dependencias/activos tipográficos/next.config.ts si hace falta trazado, docs, inspección PDF, integración, pruebas finales, revisión, GitHub y despliegue. Trabajos de servidor e interfaz son independientes salvo el contrato. Nadie revierte cambios ajenos.
## Comprobaciones
Regresiones por los siete criterios, suite completa serial con Chrome/PostgreSQL, typecheck/build:amplify y diffcheck. PDF ficticio corto y extenso renderizado con PyMuPDF/Poppler; impresión HTML con CSS verificado. Riesgo previsto2 por exportación confidencial: panel fresco corrección/seguridad/pruebas. Máximo3rondas, tarea ficha-pdf/T1; sin reabrir tareas anteriores. Objetivo<=900 líneas fuente/pruebas, dependencias/activos aparte, evitar funciones ajenas.
## Publicación
Rama/PR actuales y vista previa AmplifyOhio autorizadas en la sesión. Conservar planFREE, main sin merge y sin producción. No crear usuarios ni exportar datos reales para comprobar; evidencia local, despliegue y verificaciones inocuas remotas se distinguen.
