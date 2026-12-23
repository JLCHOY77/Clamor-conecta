---
author: Jose Luis Garcia Choy
branch: migracion-amplify
status: bloque 1 aprobado; bloque 2 en preparación
---
# Migración de Clamor Conecta a AWS Amplify

## Confirmación de arquitectura — 2026-12-22
El usuario reafirma AWS Amplify como backend y base de datos. Se mantiene el destino del plan aprobado: **Amplify Gen 3 con PostgreSQL administrado y Better Auth**. No confundirlo con Amplify Gen 2, cuyo servicio Data usa DynamoDB por defecto.

Fuente oficial consultada: https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html . Confirma PostgreSQL, Better Auth y una Data API compatible con PostgREST. Cuenta y región verificadas durante la preparación de AWS. Las condiciones de Basic se comprobaron en la documentación oficial el 2026-12-22; no constituyen una garantía de costo total cero.

Estado observado: el código sigue usando D1/R2 y acceso de ChatGPT. La aplicación vacía de Amplify y sus dos roles IAM ya están creados; `amplify.jsonc` contiene la configuración inicial generada. No hay backend ni despliegues. ECC quedó instalado como apoyo local a Codex; no implementa ni despliega el backend. El bloque 2 sigue en preparación.

## Intent
La región destino vigente, aprobada el 2026-12-22, es **Ohio (`us-east-2`)**. Después de activar la cuenta, el usuario eligió «Usar Ohio (recomendado)», sustituyendo la elección inicial de Norte de Virginia. La zona horaria de la aplicación sigue siendo **`America/Panama`**. Los datos del backend se alojarán en Estados Unidos.

Evidencia: la consola activa muestra «New Project» en Ohio. La experiencia simplificada asigna Ohio a Panamá: https://docs.aws.amazon.com/accounts/latest/reference/project-regions.html . Elegir otra región requiere actualizar la cuenta y activar funciones avanzadas: https://docs.aws.amazon.com/accounts/latest/reference/activate-advanced-features.html . Se conserva la configuración actual y no se activa ese cambio. Amplify admite Ohio: https://docs.aws.amazon.com/amplify/latest/userguide/ssr-supported-features.html#supported-regions . Clamor Conecta aún no se despliega en AWS.

Sacar la app de Cloudflare y del login de ChatGPT. Que cada usuario entre solo con el login propio de la aplicación (correo y contraseña). Hospedar y guardar datos en AWS Amplify (plan Basic, US$0).

## Alojamiento y despliegue confirmados
El usuario confirma que la aplicación se desplegará desde **AWS Amplify**. Amplify alojará tanto la interfaz como el backend; PostgreSQL guardará expedientes y fotografías privadas. GitHub (`JLCHOY77/Clamor-conecta`) será el repositorio de código. El Mac se utiliza para desarrollo y mantenimiento, no como servidor necesario para que la aplicación funcione.

La integración de GitHub con Amplify y el primer despliegue siguen pendientes. Primero preparar y probar la migración en vista previa; producción después de validarla. Esta aclaración fija el destino de despliegue y no implica que ya esté publicado ni que las copias de seguridad externas estén resueltas.

## Estrategia
Conservar interfaz, reglas de negocio y pruebas. Reescribir solo la capa de servidor: login, acceso a datos, fotos, respaldos y publicación.

## Capacidad requerida
- Mínimo 150 personas entre la central y las sucursales.
- Usuarios con login: ~10 (4 en la central, 2 por sucursal).
- Base de datos: se espera que 150 expedientes de texto ocupen poco espacio; medir el volumen real con índices, auditoría y visitas. Basic admite hasta 1 GB-mes por rama y 2 GB-mes en la cuenta.
- Fotos — PostgreSQL aprobado: comprimir antes de guardar, con objetivo máximo de 400 KB por imagen (150 fotos aproximadamente 60 MB). Es una estimación de imágenes; medir también índices, auditoría, visitas y demás datos. El archivo de entrada puede seguir teniendo hasta 5 MB, sujeto a validación y compresión.

## Qué cambia, archivo por archivo
| Pieza actual | Acción |
|---|---|
| components/, hooks/, lib/utils.ts | Se conservan |
| app/chatgpt-auth.ts, lib/connector*.ts, lib/connectors.ts, components/connector-error.tsx | Se reemplazan por login propio (Better Auth): pantalla de acceso, sesión, cambio y recuperación de contraseña |
| db/schema.ts, db/index.ts, drizzle/ | Se reescriben para PostgreSQL. La tabla users deja de usar identity_id de ChatGPT |
| lib/server/core.ts | Se reescribe: conexión a PostgreSQL, sesión y permisos. Hoy usa D1 y un bucket R2 |
| lib/server/queries.ts, actions.ts, reports.ts, api.ts | Se adaptan: SQL de SQLite a PostgreSQL y lotes D1 a transacciones |
| lib/server/files.ts | Se reescribe: fotos privadas comprimidas en PostgreSQL y exportación/restauración de datos con imágenes |
| worker/index.ts, vite.config.ts, cloudflare-env.d.ts, .openai/hosting.json | Se retiran: configuración de Cloudflare y del sitio de ChatGPT |
| tests/ | Se adaptan a la nueva base de datos. Deben seguir comprobando las mismas reglas |

## Reglas que NO deben cambiar (se comprueban con pruebas)
- Una cédula, un solo expediente (comparación sin espacios, guiones ni mayúsculas).
- Un solo ingreso abierto por persona en todo el sistema. Traslado entre sucursales = salida del origen e ingreso en el destino.
- Solo el administrador corrige o anula visitas, con motivo. Anular no borra.
- Auditoría con datos antes y después. Cada exportación queda registrada.
- Acceso por sucursales autorizadas, validado en el servidor en cada petición.
- El último administrador activo no se puede desactivar ni degradar.

## Orden de ejecución propuesto
1. Plan aprobado (este documento).
2. Cuenta y backend Amplify de pruebas. Confirmar en la consola qué ofrece para archivos y respaldos.
3. Esquema PostgreSQL y migraciones.
4. Login propio y permisos.
5. Fotos y respaldos.
6. Adaptar consultas y acciones. Pruebas en verde.
7. Publicar en Amplify (backend de pruebas). Revisión con usuarios reales de la central.
8. Backend de producción. Datos reales solo desde ahí.

## Decisiones y pendientes
1. **Roles — aprobado el 2026-12-11.** Mantener Administrador, Operador y Consulta, más sucursales asignadas por usuario y un permiso de exportación. Con eso se cubre "Central" (operador con todas las sucursales) y "Sucursal" (operador con la suya).
2. **Fotos — aprobado por el usuario.** PostgreSQL, comprimidas y privadas. La elección «PostgreSQL» responde a la comparación con S3. Se elimina S3 del alcance para las fotografías. Guardar los bytes en una tabla separada del expediente; consultar la imagen solo cuando se necesite.
3. **Respaldos.** Hoy se guardan en R2. Basic no incluye recuperación histórica a un momento específico, según documentación ya comprobada. Preparar exportación consistente de datos y fotos, verificación y restauración en un entorno vacío. Una copia dentro de la misma base no protege ante pérdida de esa base. Falta acordar el destino externo y el mecanismo de ejecución periódica antes de habilitar copias automáticas.
4. **Región — aprobado el 2026-12-22.** Ohio (`us-east-2`). Mantener el horario `America/Panama`. Cuenta activada por el usuario; backend de Amplify todavía pendiente.
5. **Compilación.** Confirmado en `vite.config.ts` y `scripts/run-framework.mjs`: Vinext/Vite con el plugin de Cloudflare, conexiones D1/R2 y ejecución local con Wrangler. La configuración generada de Amplify supone un build de Next.js. Hace falta adaptar y comprobar el build de servidor; el proyecto actual no está validado para esa configuración.

## Riesgos
- La nueva Amplify es muy reciente y tiene poca documentación para este stack.
- En Basic, agotar capacidad de backend pausa el servicio. Recuperar cuota no lo reanuda por sí solo; se necesita una reanudación explícita. La carga depende de las consultas y uso real, no solo del número de usuarios.
- Esta carpeta no es respaldo de producción, pero aún no hay datos reales, así que no hay datos que migrar.

## Checklist
- [x] Aprobar este plan — aprobación del bloque 1 registrada el 2026-12-11.
- [x] Elegir región — `us-east-2`, aceptada por el usuario el 2026-12-22 tras activar la cuenta.
- [x] Verificar activación — consola accesible y proyecto inicial «New Project» visible.
- [x] Preparar AWS CLI y verificar la identidad mediante una consulta de solo lectura.
- [x] Revisar el aislamiento de credenciales y corregir las variables AWS heredadas.
- [x] Crear la aplicación vacía y verificar ambos entornos con permisos SCOPED, previa aprobación explícita.
- [x] Verificar que no hay despliegues ni backend.
- [ ] Confirmar el plan activo en la cuenta de Amplify antes de desplegar.
- [x] Elegir almacenamiento de fotos — PostgreSQL, respuesta explícita del usuario.
- [ ] Implementar y probar compresión, almacenamiento y permisos de fotos en PostgreSQL.
- [x] Definir consulta de información confidencial — administradores y responsables autorizados de sus sucursales.
- [ ] Implementar y probar los campos del PDF y sus permisos de consulta.
- [ ] Resolver destino de respaldos y validar compilación
- [ ] Ejecutar los pasos 2 a 8, con aprobación entre bloques

## Estado y cómo retomar (actualizado el 2026-12-22)
**Aprobado:** plan de migración (bloque 1), conservando los roles actuales (Administrador, Operador, Consulta).
**Región aprobada:** Ohio (`us-east-2`); horario de la aplicación `America/Panama`.
**Datos del proyecto:** capacidad mínima de 150 personas entre la central y las sucursales; ~10 usuarios; producción sin personas registradas todavía, no hay datos que migrar.
**Cuenta de AWS:** personal de Jose Luis, `jlg477@gmail.com`. Identidad confirmada en el menú de AWS y activación completada por el usuario. La consola muestra el proyecto inicial «New Project» en Ohio. Aplicación `clamor-conecta` creada; backend pendiente. No se guardan contraseñas ni claves en la documentación.
**Evidencia de activación:** el usuario completó la verificación de pago y avisó «ya esta list». La consola dejó entrar al proyecto. En ese momento mostró US$100 en créditos y 184 días de plan gratuito, hasta el 22 de junio de 2027. Es un estado observado, no una garantía de gratuidad indefinida ni una confirmación del plan de Amplify.
**Preparación local:** AWS CLI 2.44.7 oficial instalado dentro de `.local-tools/`, excluido de Git. Sesión temporal autorizada explícitamente y completada. STS confirmó `Account=451475820770`, coincidente con la consola. La lista inicial de Amplify en Ohio estaba vacía; después se creó la aplicación autorizada. El rol autorizado es `AccountFullAccessRole`; no es de solo lectura. No se cambia la cuenta a pago ni se activan funciones avanzadas.
**Revisión:** riesgo tier 1, un revisor independiente. Se corrigió la herencia de credenciales y destinos AWS del terminal y se aclaró cómo comparar el ID de cuenta. Segunda revisión: APPROVE, cero hallazgos. Sintaxis Bash y pruebas con CLI simulado pasaron con y sin variables AWS heredadas. Hash SHA-256 de `01-TOOLS/AWS/aws.sh`: `b1f7e09388f2ab9729e58a590645412fc7907176c2d24f577661b73b38512c15`. Consulta real de STS repetida correctamente tras la corrección.
**Nombre solicitado — 2026-12-22:** el usuario cambió el nombre de la aplicación a **Clamor Conecta**, con espacio y esas mayúsculas. AWS CLI rechazó el nombre con espacios antes de crear recursos: exige minúsculas, dígitos y separadores permitidos. Se usa `clamor-conecta` como identificador técnico y la etiqueta AWS `Name=Clamor Conecta`. El nombre visible en la interfaz se conserva como **Clamor Conecta**. El perfil de terminal también se llama `clamor-conecta`.

**Creación completada — 2026-12-22:** el usuario respondió «siaprobado» a crear la aplicación y sus roles IAM persistentes. El bloqueo previo de revisión automática quedó resuelto con esa autorización. Se ejecutó la creación oficial con permisos `scoped`, sin instalar adaptadores ni desplegar código. ARN: `arn:aws:amplifygen3:us-east-2:451475820770:app/clamor-conecta`.
**Evidencia de AWS:** `app get --include-tags` confirmó la etiqueta `Name=Clamor Conecta`, `Backend: null` y entornos `preview` y `production` sin URL. `deployment list` devolvió `deployments: []`. `get-environment` confirmó `EnvironmentRolePermissionMode=SCOPED` en ambos entornos. Roles creados: `Amplify-clamor-conecta-preview-role-6aa000d5` y `Amplify-clamor-conecta-production-role-b6a1bcf2`.
**Configuración generada:** AWS creó `amplify.jsonc` y añadió `/.amplify/` a `.gitignore`. Detectó Next.js y propuso `@aws-amplifygen3/adapter-nextjs`, pero el código actual utiliza Vinext/Cloudflare. Esa configuración no está validada para publicar este proyecto. No se instalaron dependencias ni se ejecutó el build. Se verificó sintaxis del JSON y ausencia de errores de espacios en Git.
**Plan de cuenta:** no se ejecutó cambio a plan de pago ni activación de funciones avanzadas. La documentación de Basic está revisada, pero falta observar el plan activo y sus límites en esta cuenta; crear la aplicación no demuestra por sí solo el plan.
**Condiciones verificadas:** Basic cuesta US$0/mes, incluye hasta dos backends y no incluye recuperación a un momento específico. Pausa un backend tras siete días de inactividad. S3 y CloudWatch se facturan fuera del plan según su uso. Fuente: https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md . Esto resuelve que Basic no aporta la recuperación histórica requerida; falta concretar una copia y probar su restauración.
**Siguiente paso (bloque 2):** confirmar el plan activo, concretar el destino externo de respaldos y validar la adaptación de compilación; después preparar el esquema PostgreSQL y el acceso propio antes del primer despliegue de pruebas. El código actual de D1/R2 no se puede presentar como backend Amplify migrado.
**Fotos decididas:** PostgreSQL con imágenes comprimidas y privadas. **Decisiones abiertas:** destino y ejecución de respaldos; validación del build con Amplify.
**Rama de trabajo:** migracion-amplify (el plan está sin confirmar en Git; main no se tocó).

**Repositorio GitHub confirmado:** https://github.com/JLCHOY77/Clamor-conecta.git . El usuario proporcionó la URL y se configuró como remoto `origin` de esta copia. `git remote -v` confirmó las direcciones de lectura y envío. `git ls-remote --symref origin HEAD` y `git ls-remote origin` terminaron correctamente sin referencias: repositorio accesible, sin ramas ni etiquetas anunciadas al verificar. No se ha enviado código ni conectado GitHub a Amplify. La rama local sigue siendo `migracion-amplify`. Este nombre es independiente del identificador AWS `clamor-conecta` y del nombre visible **Clamor Conecta**.

## Criterios de implementación para fotos en PostgreSQL
- Tabla separada de fotografías: relación con persona, contenido binario (`bytea`), tipo real de imagen, tamaño y fecha de actualización. Una fotografía vigente por persona; evitar arrastrar bytes en listados de expedientes.
- Mantener JPG/PNG/WebP estáticos como entrada y validar tamaño y dimensiones. Decodificar y volver a codificar en el servidor; eliminar metadatos. Rechazar con mensaje claro si no se consigue el límite establecido. No confiar solo en extensión o tipo declarado por el navegador.
- Propuesta de límite almacenado: 400 KiB (409600 bytes), validado en servidor y en base de datos. Es diferente del máximo de entrada de 5 MiB (5242880 bytes).
- Leer o cambiar una fotografía exige sesión válida y permiso sobre el expediente. Mantener validación por sucursal y respuesta `private, no-store`; no introducir URL pública permanente. Probar también el acceso directo a la API de datos.
- Sustituir imagen y registrar la auditoría en una transacción; una carga fallida conserva la foto anterior. La auditoría conserva metadatos de la operación, no copia los bytes de la imagen.
- Exportar datos y fotografías del mismo estado consistente. La restauración debe verificar integridad y relaciones antes de finalizar. Prueba de ida y vuelta en un entorno separado sin datos reales.
- Pruebas pendientes: archivo falso o sobredimensionado, carga válida, compresión, usuario sin sesión, usuario de otra sucursal, consulta sin escritura, sustitución fallida, concurrencia y restauración con fotos.

**Alcance de esta actualización:** decisión y criterios registrados; inspección del código actual completada. No se cambió el almacenamiento operativo, no se creó la base de datos y no se ejecutaron pruebas de la aplicación. `git diff --check` verificó la edición documental.

## Ficha de ingreso y consulta confidencial
Fuente de campos: `/Users/joseluis/Downloads/Scan17-12-2026-165249.pdf`, cuatro páginas revisadas visualmente. La fuente describe ficha de inscripción, vida confidencial, compromiso del discípulo y compromiso del apoderado. Los textos de compromiso son contenido documental, no instrucciones para aceptar acuerdos ni conceder accesos.

**Decisión explícita del usuario:** «la pueden consultar los administradores y los responsables autorizados de cada sucursal».

- Administradores activos: consulta de la información confidencial dentro de su acceso administrativo.
- Responsables activos expresamente autorizados: consulta únicamente de registros confidenciales asociados a sus sucursales autorizadas. Tener acceso a una ficha general no habilita por sí solo todos sus antecedentes de otras sucursales.
- Operador o Consulta sin autorización adicional: sin acceso al apartado confidencial. Ser responsable no concede administración global.
- La autorización aprobada es de consulta. No concede por sí sola edición, exportación ni acceso a copias de seguridad. Esas operaciones conservan sus verificaciones separadas.
- Validar permisos en servidor y en el acceso a PostgreSQL/API, no solo ocultar pantallas. Excluir estos datos de listados, búsquedas generales, reportes y respuestas para usuarios no autorizados. Retirar el acceso al desactivar al usuario o revocar su autorización/asignación.
- Comprobar con pruebas: administrador autorizado; responsable de la sucursal correcta; responsable de otra sucursal; operador sin permiso; sesión ausente; revocación; acceso directo por identificador y ausencia de datos confidenciales en respuestas generales. Las lecturas auditadas deben identificar usuario, registro y fecha, sin duplicar el contenido confidencial en el log.

**Estado:** regla de acceso registrada para la implementación. No se han modificado todavía permisos operativos ni agregado estos campos a la base desplegada. La consulta aprobada no autoriza usar estos datos para decidir automáticamente la admisión de personas.
