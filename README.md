# Clamor Conecta — Clamor en el Barrio Panamá

Aplicación web en español para expedientes con fotografía, fichas de ingreso y visitas por sucursal. Cada cédula tiene un expediente único. Cada visita conserva su ingreso y salida.

## Estado del proyecto — 23 de diciembre de 2026

La [vista previa de Clamor Conecta](https://preview-huw3--clamor-conecta.amplify.app) está publicada en **AWS Amplify Gen 3**, con **Next.js, PostgreSQL17 y Better Auth** mediante el SDK oficial. AWS construyó el código para Linux y aplicó las dos migraciones. Se comprobaron el inicio y cierre de sesión reales, la conexión PostgreSQL y el rechazo de acceso sin autorización.

Región **Ohio (`us-east-2`)**; horario **`America/Panama`**. El código está publicado en [la revisión1 de GitHub](https://github.com/JLCHOY77/Clamor-conecta/pull/1). Este despliegue se envió desde fuente mediante la CLI de Amplify; la integración de despliegue automático desde GitHub no está conectada. Producción no tiene despliegue activo y la cuenta AWS conserva FREE/ACTIVE.

La cuenta propietaria está creada. AWS aceptó enviar los enlaces de verificación y establecimiento de contraseña. Falta que el propietario confirme su correo, entre e inicialice el sistema. Las pruebas de fotos, fichas y restauración aprobaron localmente; su recorrido completo en AWS sigue pendiente de esa inicialización. Consulta la [evidencia de vista previa](02-DOCS/wiki/sdd/verifications/preview-amplify-2026-12-23.md).

Consulta la [especificación aprobada](02-DOCS/wiki/sdd/specs/amplify-ingresos.md), el [plan de implementación](02-DOCS/wiki/sdd/plans/amplify-ingresos.md) y el [registro de migración](02-DOCS/wiki/ftd/migracion-amplify.md). Los archivos históricos de D1/R2/Sites no son el procedimiento de ejecución ni publicación actual.

ECC está instalado localmente para Codex junto a RSC. Sus guías no autorizan despliegues ni cambios globales. Consulta [la integración de ECC](.codex/ECC.md) y [su instalación](02-DOCS/wiki/ftd/instalacion-ecc.md). Los componentes locales ignorados por Git no aparecen automáticamente en un clon.

## Acceso y primera configuración

1. Configura el backend autorizado de Amplify y sus variables de servidor y cliente. El correo propietario del servidor es `CLAMOR_OWNER_EMAIL=jlg477@gmail.com`.
2. Prepara esa cuenta en el proveedor de autenticación y verifica su correo. Solo esa identidad verificada puede inicializar el sistema vacío; conocer el correo no concede acceso.
3. Entra por `/login` con correo y contraseña. **Inicializar mi sistema** crea el administrador y las sucursales Central, San Miguelito, Chorrera y Chiriquí.
4. El administrador crea las demás cuentas desde Administración, asignando rol y sucursales. No existe registro público. El servidor vincula la cuenta de acceso con el usuario de la aplicación.
5. Cada usuario usa la recuperación de contraseña en `/login` para establecer o recuperar su clave. El envío real de mensajes y los destinos permitidos deben configurarse y probarse en el proveedor antes de habilitar usuarios.

Las contraseñas y sesiones pertenecen al servicio de autenticación. La aplicación consulta rol, estado y permisos por sucursal en cada petición. Desactivar una cuenta revoca su acceso a datos aunque conserve una sesión. No hay identidades simuladas habilitadas en la aplicación de desarrollo ni personas ficticias precargadas: las simulaciones existen exclusivamente en las pruebas.

## Uso diario

### Expediente y fotografía

En Personas, registra nombre, apellido, cédula y ocupación. Usa fecha de nacimiento para calcular edad o edad declarada si no conoces la fecha; el sistema conserva cuándo se declaró y no inventa una fecha.

La fotografía es opcional. Se admiten JPG, PNG o WebP estáticos de hasta **5 MiB**, máximo 4096 píxeles por lado y 16 megapíxeles. El servidor valida, recodifica, elimina metadatos y reduce la imagen a **400 KiB como máximo**. Conserva el formato admitido y guarda los bytes privados en PostgreSQL. Una carga inválida no sustituye la foto anterior. En equipos compatibles se puede usar la cámara; también se puede seleccionar un archivo.

La cédula se muestra como se escribió; la detección de duplicados ignora espacios, guiones y mayúsculas. Si existe, utiliza ese expediente.

### Ficha de ingreso

Desde el detalle de la persona, abre **Ficha de ingreso** y selecciona una sucursal autorizada. La ficha general reúne los campos del documento de ingreso: información personal adicional, familia, ubicación, contacto, trabajo, compromiso y firmas. Cada persona puede tener una ficha por sucursal; sus visitas siguen siendo registros separados.

Administradores y operadores autorizados pueden editar la ficha general. El rol Consulta solo lee. Los antecedentes confidenciales están separados: los consultan administradores y responsables con autorización expresa para esa sucursal; inicialmente solo el administrador los edita. Asignar una sucursal no concede por sí solo acceso confidencial. Ese permiso se administra con una casilla adicional y se revoca inmediatamente en servidor.

Las firmas se capturan como imagen, dibujando o cargando PNG. La captura no certifica identidad ni otorga validez legal por sí sola. Los datos confidenciales y firmas no se incluyen en reportes generales; sí forman parte del respaldo integral reservado a administradores.

### Ingresos y salidas

Busca por nombre, apellido o cédula. Selecciona **Registrar ingreso**, elige sucursal y confirma. La hora automática viene del servidor. Para salir, utiliza Personas presentes o el expediente y confirma persona y sucursal. En un reingreso se utiliza el mismo expediente.

Solo puede existir una visita abierta por persona en todo el sistema, incluso ante peticiones simultáneas. Para cambiar de sucursal, registra primero la salida. Una sucursal desactivada impide nuevos ingresos pero permite cerrar visitas pendientes.

Solo el administrador puede introducir fechas históricas, corregir o anular visitas, con motivo obligatorio. La auditoría conserva antes y después y no permite edición ni borrado. Anular conserva el registro y lo excluye de totales normales. Se rechazan fechas futuras, salidas anteriores e intervalos superpuestos.

### Roles, panel y reportes

| Rol | Permisos |
| --- | --- |
| Administrador | Todas las sucursales, usuarios, fichas confidenciales, correcciones, auditoría y copias. |
| Operador | Expedientes compartidos y ficha general; movimientos de sus sucursales con hora automática. |
| Consulta | Lectura de expedientes y movimientos permitidos de sus sucursales. |

La exportación requiere permiso específico o rol administrador. El último administrador activo no puede desactivarse ni degradarse. La consulta de movimientos y presencia está limitada por sucursal: una visita histórica autorizada no revela la presencia actual en otra sucursal.

El panel cuenta presentes y eventos del día en `America/Panama`. Los reportes incluyen personas, presentes, ingresos, salidas, historial, totales por sucursal, resumen diario y anulaciones para administradores. Excel y PDF respetan filtros y permisos; las cédulas se conservan como texto. La política de conservación en días no borra datos automáticamente.

## Copias y restauración

Las copias contienen datos personales, fotos, fichas y antecedentes confidenciales. Restringe su descarga y custódialas fuera del sistema original.

- Administración permite **generar y descargar** un respaldo JSON integral. Preparar la descarga no significa que el archivo se haya guardado externamente. La fecha visible corresponde a la última copia generada.
- **No hay copia automática externa habilitada.** El destino y la programación siguen pendientes de decisión. No se presenta una copia dentro de la misma base como protección externa.
- La restauración requiere administrador, motivo y un sistema sin personas registradas. No sustituye una base con expedientes.
- La interfaz admite hasta **128 MiB**, 500 personas, 2.000 visitas, 5.000 fichas y 500 fotos. La descarga y restauración necesitan memoria proporcional al archivo. Volúmenes mayores requieren un procedimiento administrado adicional.
- Se valida formato, integridad, relaciones, imágenes y coherencia temporal antes de aceptar. La importación es transaccional: un fallo no deja registros parciales.
- Se conserva la identidad del administrador actual y la auditoría existente. Las demás cuentas quedan **inactivas**, sin exportación ni permisos confidenciales activos. Se conservan sus asignaciones de sucursal para revisión; el administrador debe reactivar cada cuenta y conceder expresamente sus permisos.

Para una comprobación adicional sin subir ni modificar datos, ejecuta el verificador local con la ruta del archivo:

```sh
node scripts/backup-verify.mjs /ruta/respaldo.json
```

Este verificador conserva comprobaciones del formato anterior: revisa integridad y referencias básicas, pero no valida los campos de las fichas nuevas. No acredita por sí solo que un respaldo actual sea restaurable. El servidor sí valida las fichas; prueba la restauración completa en un entorno separado.

## Desarrollo local

Requisitos: **Node.js24 o superior**, npm, Git y PostgreSQL17 dedicado en este equipo. El código utiliza Next.js y el conector PostgreSQL de Amplify en la nube. Las pruebas levantan bases efímeras con `embedded-postgres`; no usan datos de producción.

Instala las dependencias y copia el ejemplo de configuración a un archivo local ignorado por Git:

```sh
npm ci
cp .env.example .env.local
```

Edita `.env.local` con la conexión de tu base local y la configuración del backend de autenticación autorizado. No publiques este archivo. Las variables `NEXT_PUBLIC_` solo admiten la URL y la clave publicable del backend, nunca contraseñas ni credenciales IAM.

Para preparar únicamente el esquema local, este comando carga el archivo de entorno y ejecuta las migraciones:

```sh
node --env-file=.env.local scripts/prepare-local.mjs
```

`npm run setup:local` ejecuta el mismo preparador y carga `.env.local` si existe. El script solo acepta conexiones PostgreSQL a **127.0.0.1 o ::1**, sin parámetros alternativos, y rechaza un contexto de despliegue Amplify. No contacta servicios cloud. Utiliza una base dedicada: crea los esquemas locales y, si faltan, los roles sin login `anon` y `authenticated` que requieren las migraciones. La cuenta local necesita permisos para esas operaciones y la extensión `btree_gist`.

Las migraciones de `migrations/` y su registro `private.local_schema_migrations` se aplican en una transacción. Un bloqueo coordina ejecuciones simultáneas; las sumas de integridad detectan archivos aplicados que hayan cambiado. No edites ni borres migraciones aplicadas. Si una base existente fue creada fuera de este registro, usa una base local nueva o un procedimiento de adopción revisado; el script no marca tablas existentes como migradas.

Inicia Next.js con:

```sh
npm run dev
```

Abre la dirección local indicada, normalmente `http://127.0.0.1:3000`. Preparar la base no crea un servicio de autenticación: el acceso real requiere el backend autorizado, correo verificado y variables correspondientes. No hay un acceso de prueba que omita la autenticación.

Para comprobar el código sin publicar:

```sh
npm test
npm run typecheck
npm run build
```

Las pruebas PostgreSQL necesitan poder abrir puertos locales. `npm run build` compila Next.js. `npm run build:amplify` prepara el artefacto del adaptador de Amplify; no prueba por sí solo un despliegue. La configuración de Drizzle genera propuestas SQL en `migrations/generated/`: revisa y añade las migraciones finales en `migrations/`, conservando restricciones, permisos y disparadores escritos a mano.

## Publicación en Amplify

`amplify.jsonc` configura la instalación, compilación del adaptador y autenticación sin registro público. El backend administrado usa el conector de Amplify y el rol del servidor; no configures `CLAMOR_DATABASE_URL` en AWS. Define el propietario en variables del servidor y configura las URLs, claves publicables, correo y destinos de recuperación autorizados.

La vista previa aprobó migraciones, construcción Linux, sesión real y rechazo de acceso no autorizado. Tras inicializar el propietario, quedan las comprobaciones completas de permisos por sucursal, fotos, fichas, reportes y restauración en AWS. `.amplifyignore` excluye credenciales, documentos, respaldos y la configuración histórica de Vite. La integración automática de GitHub y producción siguen pendientes; no reutilices el procedimiento histórico de Sites/D1/R2.

## Seguridad operativa

- Completa la configuración del propietario antes de conceder acceso.
- Revisa correo, rol, sucursales y permiso confidencial al crear o modificar cuentas.
- Desactiva las cuentas que ya no necesitan acceso.
- Las fotos se sirven con autenticación y sin enlaces públicos permanentes.
- Guarda copias fuera del sistema y prueba la restauración periódicamente en un destino separado.
- No guardes copias, datos personales, credenciales ni archivos `.env.local` en Git.

## Estructura

- `app/`: interfaz Next.js, acceso y rutas.
- `lib/server/`: autorización, reglas, fichas, reportes y fotos/copias.
- `db/schema.ts`, `db/postgres.ts` y `migrations/`: modelo, adaptador y migraciones PostgreSQL.
- `lib/intake-fields.ts`: campos tipados de la ficha de ingreso.
- `tests/`: pruebas con bases temporales y fronteras externas simuladas.
- `amplify.jsonc`: preparación del despliegue y autenticación.
- `API-CONTRACT.md`: contrato de mantenimiento.

## Identidad visual

Nombre: **Clamor Conecta**. Logo original proporcionado por Clamor en el Barrio Panamá, sin alteraciones. Colores: rojo `#BD2229`, blanco y carbón `#242124`. Los colores de estado conservan su significado.

### Antes de habilitar recuperación de contraseña en producción

La página de acceso usa `Referrer-Policy: no-referrer` y retira el token de recuperación de la dirección visible. El proveedor añade ese token a la consulta del enlace, por lo que los registros de acceso del alojamiento deben permanecer desactivados. La auditoría funcional de la aplicación continúa en PostgreSQL.

En la configuración autorizada del entorno, este comando desactiva la entrega de registros HTTP a CloudWatch y S3. Preview ya se comprobó sin entrega de logs de acceso antes de solicitar enlaces reales. Producción conserva el valor predeterminado de CloudWatch5% y necesita esta corrección antes de habilitar acceso real; todavía no se ha modificado ni publicado producción.

```sh
bash 01-TOOLS/AWS/aws.sh amplifygen3 logs edit --env production --access-log-cwl-sampling-rate 0 --access-log-s3-sampling-rate 0
bash 01-TOOLS/AWS/aws.sh amplifygen3 logs-config get --env production
```

Las tasas cero deben confirmarse antes de probar enlaces reales. AWS indica que un cambio puede tardar hasta tres minutos en aplicarse. [Configuración oficial de registros](https://docs.aws.amazon.com/amplify/latest/userguide/using-access-logs.html).

La restauración de archivos grandes se carga en fragmentos de 1 MiB, por debajo del límite HTTP del alojamiento. Los fragmentos se guardan temporalmente en tablas privadas, pertenecen al administrador que inicia la carga y caducan a los treinta minutos. La limpieza se ejecuta con la siguiente operación de carga autorizada. No son una copia de seguridad externa; una restauración fallida no modifica expedientes. Una carga interrumpida sin identificador recuperable exige esperar su caducidad antes de iniciar otra.
