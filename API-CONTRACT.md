# Contrato API v1
Todas las respuestas JSON salvo foto/export/backup. Error {error:string} con status 400/401/403/404/409. GET /api/state devuelve identidad; no requieren setup los GET /api/state. Autenticación gestionada ChatGPT del Site; sin identidad 401, interfaz ofrece /signin-with-chatgpt?return_to=/ target=_top. Resto de peticiones requieren identidad y usuario activo. POST exige Origin igual al request.url origin cuando presente; JSON para acciones.

## Modelos (snake_case)
User {id:string,email:string,name:string,role:'admin'|'operator'|'viewer',active:number,can_export:number,branch_ids:string[]}
Branch {id:string,name:string,address:string,description:string,active:number}
Person {id:string,first_name:string,last_name:string,cedula:string,birth_date:string|null,declared_age:number|null,age_declared_at:string|null,occupation:string,notes:string,photo_key:string|null,created_at:string,updated_at:string,age:number|null,status:'inside'|'outside',current_branch:string|null,current_branch_id:string|null,open_visit_id:string|null}
Visit {id:string,person_id:string,branch_id:string,entry_at:string,exit_at:string|null,entry_notes:string,exit_notes:string,entry_user:string,exit_user:string|null,voided_at:string|null,void_reason:string|null,first_name:string,last_name:string,cedula:string,branch_name:string,photo_key:string|null}
Audit {id:string,user_name:string,action:string,entity:string,entity_id:string,at:string,before_json:string|null,after_json:string|null,reason:string|null}

GET /api/state => {needs_setup:boolean,user:User|null,identity:{email:string,name:string},branches:Branch[],settings:{timezone:string,retention_days:number|null},last_backup:string|null}. Si no hay admin, needs_setup true. Usuario no invitado: 403, interfaz muestra acceso restringido.
POST /api/setup {name?:string} => {ok:true}. Solo primera identidad autenticada del Site privado, operación atómica. Crea admin y 4 sucursales. Sin password local.
POST /api/action {action:string,payload:object} => {ok:true,id?:string}
Acciones:
- person.save {id?:string,first_name,last_name,cedula,birth_date?:string|null,declared_age?:number|null,occupation,notes?:string}. Admin y operator.
- visit.enter {person_id,branch_id,entry_at?:string,entry_notes?:string,reason?:string}. Operador fechas automáticas; admin fecha histórica opcional con reason.
- visit.exit {id,exit_notes?:string,exit_at?:string,reason?:string}. Similar fecha histórica.
- visit.correct {id,branch_id,entry_at,exit_at?:string|null,entry_notes?:string,exit_notes?:string,reason}. Admin.
- visit.void {id,reason}. Admin.
- branch.save {id?:string,name,address?:string,description?:string,active?:number}. Admin.
- user.save {id?:string,email,name,role,active:number,can_export:number,branch_ids:string[]}. Admin. Invita por email, no registro público, email case insensitive. No eliminar último admin.
- settings.save {timezone:string,retention_days:number|null}. Admin. Validar IANA timezone; no borrado automático.
- backup.create {}. Admin; backup completo D1+R2 con manifest/checksums en R2. También diario al usar la app.

GET /api/data?view=people|present|visits|audit|users&page=1&pageSize=20&q=&branch=&status=&from=&to=&dateField=entry|exit&sort=name|created&person= => {rows:any[],total:number,page:number,pageSize:number}. Autorización servidor. people global para admin/operator como búsqueda de expediente compartido; viewer solo expedientes con al menos una visita válida en sus sucursales autorizadas. Historia de visitas solo sucursales autorizadas. present/visits branch restringido. users y audit admin. q acento/case insensitive y cédula normalizada. status inside/outside para people y open/closed/void para visits. date strings YYYY-MM-DD interpretados timezone. person limita historial por persona. Con person en people devuelve ficha única. Orden siempre estable.
GET /api/dashboard?branch= => {people:number,present:number,entries:number,exits:number,by_branch:{id:string,name:string,present:number,entries:number,exits:number}[],recent:Visit[]}. Totales hoy según timezone. people número expedientes compartidos para admin/operator; para viewer cuenta solo expedientes con visita válida en sucursales autorizadas.
POST /api/photo/{person_id} multipart FormData file => {ok:true}. Admin/operator, valida estructura completa de contenedor y cabeceras de imagen (PNG además CRC e inflación exacta acotada), tamaño5MB, máximo4096px por lado/16MP, imágenes estáticas JPG/PNG/WebP; PNG máximo64MB descomprimidos; auditoría.
GET /api/photo/{person_id} => imagen privada, autenticado; viewer requiere una visita válida de la persona en sus sucursales autorizadas; 404 si sin foto. Nunca usar photo_key como URL.
GET /api/export?report=people|present|entries|exits|history|branches|daily|void&format=xlsx|pdf&q=&branch=&from=&to=&person= => archivo attachment. Admin o can_export; void admin. history requiere person. Mismos filtros servidor. XLSX ExcelJS y PDF pdf-lib disponibles como dependencias. Metadatos y encabezado repetido. Cédulas string, neutralizar fórmulas.
GET /api/backup => descarga backup JSON completo incluyendo fotos base64; admin, auditar. Para grande usar manifest + archivos R2; documentar límite y mantener backup automático por objetos.
POST /api/restore multipart file backup.json y reason => restaura backup validado en app vacía o reemplaza tras validación; admin y confirmación frontend; no limpiar auditoría actual, agregar restauración. Implementar si es posible con seguridad; alternativamente script restauración offline documentado T003.

## Procedencia de usuarios históricos
Visit.entry_user, exit_user y void_user son nombres visibles históricos, no claves de usuarios. Se conservan al renombrar cuentas o restaurar. La identidad individual estable de cada acción está en audit.user_id y su nombre histórico en audit.user_name; el identificador de auditoría importado conserva procedencia original y no se reescribe a la cuenta del sistema destino. user_branches sí contiene claves relacionales y se remapea por correo al restaurar.

## Interfaz
Pantalla needs_setup con botón Inicializar mi sistema. Login proveedor cuando 401. Después dashboard y navegación. No datos demo. user.name/role + salir /signout-with-chatgpt?return_to=/. Campo photo file capture opcional cámara en móvil; mostrar preview. En edición fetch person real. Botones y permisos alineados role. Filtros fechas y sucursal; reportes config; usuarios con checkboxes sucursales y permiso export; conservar fechas si error.
