---
type: plan
timestamp: 2026-12-03T17:10:00Z
---
# Plan de implementación
## 0 Global Constraints
Español, America/Panama, fechas UTC, SQL atómico, fotos privadas R2, D1 persistente, roles admin/operator/viewer y autorización servidor. Sitio privado. No registro público. No contraseñas propias: proveedor gestiona acceso y recuperación. Node >=22.13.
## T001 Base y servidor (AC1-10)
Crear esquema Drizzle, migración SQL, triggers integridad, API, validación, autenticación por headers de plataforma y roles por email. Backup diario y manual, fotos privadas y exportación.
Consumes: API-CONTRACT.md, prompt y spec. Produces: app/api/[[...path]]/route.ts, lib/server/*, db/schema.ts y drizzle/*.sql. No editar UI, worker/index.ts ni package.json.
Check: typecheck, migración y pruebas de API autorizada/no autorizada.
## T002 Interfaz (AC1-8,11)
Panel, expedientes, presentes, movimientos, reportes, administración y auditoría, modales edición/visita/salida/corrección, fotos cámara, paginación y filtros.
Consumes API-CONTRACT.md. Produces app/page.tsx, app/dashboard.tsx, app/globals.css, app/layout.tsx. No editar servidor.
Check: typecheck y prueba de navegador desktop/móvil.
## T003 Pruebas y entrega (AC1-12)
Probar API contra D1 local real, integridad y permisos, exportaciones, backups/restauración, manual y publicación privada. Sin datos de prueba en producción.
Consumes T001, T002, API-CONTRACT.md. Produces tests/, README.md, scripts backup/restore, evidencia y zip.
Check: npm test; npm run typecheck; build; publicación privada verificada.
## Riesgo
Autenticación y migraciones: tier 2; revisión independiente correctness/security/tests antes de publicación.
