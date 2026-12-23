---
type: plan
status: approved
branch: migracion-amplify
timestamp: 2026-12-22T23:00:00Z
---
# Plan de implementación Amplify
## 0. Global Constraints
Clamor Conecta; Ohio us-east-2; America/Panama; Node 24; PostgreSQL 17; Next.js; fotos <=409600 bytes almacenadas y <=5242880 bytes entrada; sin planes pagados ni secretos en Git; proteger sucursal en servidor. Administrador/Operador/Consulta. Solo administrador edita confidenciales; responsables explícitos consultan los de sus sucursales.
## 1. Context & constraints
Spec ../specs/amplify-ingresos.md AC1-8 y plan FTD aprobado. Reutilizar interfaz y operaciones; sustituir adaptadores Cloudflare y sesión ChatGPT. No hay datos reales que migrar.
## 2. Architecture
Navegador -> Next rutas /api -> reglas/permiso -> PostgreSQL mediante SDK oficial db-js. Navegador/servidor -> Better Auth gestionado Amplify mediante SDK oficial. No permitir acceso anónimo o authenticated a tablas de aplicación vía PostgREST; API propia comprueba todos los permisos. Migrations mantienen integridad incluso ante concurrencia. Fotos bytea; datos confidenciales tabla separada.
## 3. Interfaces & contracts
- db/postgres.ts exporta database(): objeto prepare(sql).bind(...args).all()/first()/run(), batch(statements) con results y meta.changes. batch es transacción; SQL placeholders ? traducidos con lexer; marca condicional de auditoría changes() solo mira comando previo dentro de batch. Exporta withTransaction(fn) para operaciones complejas y query(sql,args) si hace falta. SDK oficial db-js pgConfig para nube; CLAMOR_DATABASE_URL explícito para pruebas locales, nunca default de producción.
- Tablas base compatibles con db/schema.ts actual, fechas texto ISO UTC, flags enteros0/1. Añadir user_branches.can_view_confidential integer0/1. Tablas photos(id text PK,person_id text unique FK,content bytea,content_type text,size integer,updated_at text); intakes(id text PK,person_id text FK,branch_id text FK,general_json text,created_at text,updated_at text,unique(person_id,branch_id)); intake_confidential(intake_id text PK FK,data_json text,updated_at text). Sin columna confidencial en people.
- GET /api/intake?person_id=...&branch_id=... -> {id,general,confidential:null|object,can_read_confidential:boolean,can_edit_confidential:boolean}; usuario con acceso general sucursal puede leer general, solo autorizado recibe confidential. POST /api/action {action:'intake.save',payload:{person_id,branch_id,general,confidential?}}; confidencial presente exige admin. POST /api/action user.save acepta confidential_branch_ids, subconjunto de branch_ids. /api/state user incluye confidential_branch_ids.
- General ficha: diccionario campos string con nombres snake_case (schema congelado en lib/intake-fields.ts), family_contacts array hasta10 de {relationship,name,phone,age,email,occupation}; firmas opcionales PNG dataURL en campos *_signature, nunca auto-firma.
- Confidencial: {personal_background,pending_causes,observations,medical_allergies,tbc,sti,hiv_other,family_background,conduct_notes,treatment}, strings opcionales. UI neutral, referencias originales aparte, no algoritmos de clasificación.
- Fotos y backups conservan endpoints y respuestas existentes /api/photo/:id, /api/backup, /api/restore, acción backup.create. Cambio de backend no cambia contrato UI. Copia manual en descarga; no falsa copia automática durable en misma base.
## 4. Data model & flow
Campos PDF generales por ficha persona+sucursal; expediente único y visitas globales. Confidential en tabla separada y grants adicionales por sucursal. Imagen binaria, auditoría solo metadatos sensibles. Datos sensibles excluidos de reportes generales. Restauración exige admin y destino sin expedientes; guarda identidad actual y no reactiva cuentas ajenas sin revisión.
## 5. Testing strategy
AC1 auth SDK en frontera, propietario, rechazo no autorizado; AC2 SQL real/integración para invariantes; AC3/4 API y formulario con permisos/sucursales y revocación; AC6 fixtures reales JPG/PNG/WebP y sustitución fallida; AC7 backup restore ida/vuelta/corrupto; AC8 tsc/build/adapter. Tests nuevos deben demostrar fallos antes de implementación. Mocks solo identidad/SDK externo, no reglas ni base.
## 6. Sequencing & dependencies
T1 base PostgreSQL + adapter + tests reales (db/,migrations/,tests/postgres*).
T2 runtime Next + auth + conexión core/API (root).
T3 fotos/backups PostgreSQL (lib/server/files.ts y tests/files*) después contrato T1 congelado; implementación independiente sobre ese contrato.
T4 fichas/permisos endpoints (root) y UI (app/dashboard.tsx,app/components/intake-form.tsx), después metadatos lib/intake-fields.ts congelados.
T5 integración tests existentes adaptados a PostgreSQL + build + tres revisores y correcciones.
T6 preparar entrega; verificar plan/backend AWS antes de despliegue preview autorizado; no producción automática.
## 7. Risks & open decisions
Riesgo alto: auth y permisos -> pruebas negativas y revisión; concurrencia -> restricciones SQL/transacciones y tests simultáneos; runtime AWS -> SDK oficial y verificación real separada. Destino backup automático pendiente; no bloquea implementación manual ni pruebas. SMTP/password recovery gestionado AWS se verifica al disponer backend, no afirmar email entregado desde tests.
## Tasks
- [x] T1 PostgreSQL y transacciones. Check: tests SQL y adapter.
- [x] T2 Next y auth. Check: rechazo sesión inválida/propietario y build.
- [x] T3 Fotos y respaldo. Check: roundtrip, compresión, errores.
- [x] T4 Ficha y permisos. Check: CRUD y aislamiento por sucursal.
- [x] T5 Suite integrada, build y revisión tres lentes.
- [x] T6 Entrega local y estado real cloud documentado. Publicación pendiente de aprobación.
