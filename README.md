# Clamor Conecta — Clamor en el Barrio Panamá

Aplicación web en español para guardar expedientes con fotografía y controlar ingresos, salidas y reingresos por sucursal. Cada cédula tiene un único expediente; cada visita conserva su propio ingreso y salida.

## Acceso y primera puesta en marcha

1. Abre la dirección privada entregada con la aplicación e inicia sesión con tu cuenta ChatGPT.
2. El propietario debe realizar la primera configuración antes de compartir acceso. Pulsa **Inicializar mi sistema**. Esta acción crea tu usuario administrador y las sucursales Central, San Miguelito, Chorrera y Chiriquí.
3. En Administración, revisa las sucursales y crea los usuarios por su dirección de correo, rol y sucursales autorizadas.
4. Para que otra persona entre, también debe tener acceso al Site privado desde la configuración de uso compartido de la plataforma. Invitarla dentro de la aplicación no comparte automáticamente el Site.
5. El usuario debe iniciar sesión en ChatGPT con el mismo correo que registró el administrador. No existe registro público de operadores.

La autenticación, el cambio de contraseña, la recuperación de cuenta y el cierre de las sesiones de ChatGPT pertenecen al proveedor. La aplicación no almacena contraseñas locales. Sus roles y permisos por sucursal se consultan en el servidor en cada petición: desactivar una cuenta impide que siga usando la aplicación aunque conserve una sesión del proveedor.

No hay personas ficticias precargadas en producción. La cuenta de prueba local es únicamente una simulación del entorno de desarrollo.

## Uso diario

### Crear un expediente

En Personas, elige registrar una persona. Completa nombre, apellido, cédula y ocupación. Introduce fecha de nacimiento para calcular la edad o una edad declarada si no conoces la fecha. Si solo registras edad, el sistema conserva cuándo se declaró; no inventa una fecha de nacimiento.

La fotografía es opcional. Puedes elegir un JPG, PNG o WebP estático de hasta 5 MB, con un máximo de 4096 píxeles por lado y 16 megapíxeles. El contenido y la estructura de la imagen se validan antes de guardarla. En dispositivos compatibles puedes tomarla con la cámara. Si la cámara no está disponible, carga un archivo. Revisa la imagen antes de guardar.

La cédula se muestra como la escribiste, pero la comparación de duplicados ignora espacios, guiones y mayúsculas. Si ya existe, abre el expediente encontrado para registrar otra visita.

### Registrar ingreso y salida

Busca a la persona por nombre, apellido o cédula. Selecciona **Registrar ingreso**, elige la sucursal y confirma. La fecha y hora automáticas vienen del servidor.

Para la salida, abre Personas presentes o su expediente y selecciona **Registrar salida**. Verifica la persona y la sucursal antes de confirmar.

Cuando regrese, vuelve a registrar un ingreso desde su mismo expediente. No crees otra persona. Cada visita queda en el historial.

Solo puede existir un ingreso abierto por persona en todo el sistema. Para cambiarla de sucursal, registra su salida del origen y después su ingreso en el destino. Una sucursal desactivada no admite nuevos ingresos, pero permite cerrar visitas pendientes.

### Correcciones y anulaciones

Solo un administrador puede registrar fechas históricas, corregir o anular visitas. Debe indicar el motivo. El historial de auditoría conserva la acción y los datos anteriores y posteriores. Anular no elimina el registro; lo excluye de los totales normales.

No se pueden introducir visitas futuras, salidas anteriores al ingreso o intervalos de una misma persona que se superpongan.

### Roles

| Rol | Permisos |
| --- | --- |
| Administrador | Todas las sucursales; expedientes, visitas, correcciones, usuarios, reportes, auditoría y copias. |
| Operador | Expedientes compartidos y movimientos de sus sucursales; registra ingresos y salidas con hora automática. |
| Consulta | Lectura de expedientes y movimientos de sus sucursales; no modifica información. |

La exportación requiere permiso específico o rol administrador. El último administrador activo no puede desactivarse ni degradarse.

Los expedientes son compartidos para evitar duplicaciones. El detalle de los movimientos está restringido por sucursal. La alerta de un ingreso abierto en otra sucursal permite identificar el bloqueo sin habilitar su modificación.

### Panel y reportes

El panel muestra las personas presentes y los eventos de ingreso y salida del día, aplicando la zona horaria configurada. Los filtros permiten seleccionar sucursal, estado y fechas.

Los reportes incluyen personas, presentes, ingresos, salidas, historial individual, totales por sucursal, resumen diario y anulaciones para administradores. Elige filtros antes de exportar a Excel o PDF. Las exportaciones respetan permisos y conservan las cédulas como texto.

La zona horaria inicial es **America/Panama**. Las horas se almacenan de manera consistente y se muestran en formato de 24 horas. La configuración de conservación expresa una política en días; no borra información automáticamente.

## Copias de seguridad

Las copias contienen datos personales y fotografías. Guárdalas en un lugar privado y limita quién puede descargarlas.

- Desde Administración, el administrador puede solicitar una copia y descargarla.
- La aplicación genera una copia automática diaria al recibir actividad autenticada. **No equivale a una tarea programada a una hora fija:** si no hay uso, no se dispara una copia nueva.
- Los datos y archivos alojados persisten en D1 y R2, separados del almacenamiento del navegador.
- Antes de una restauración, conserva una copia independiente del estado actual. La interfaz solo permite restaurar en un sistema sin personas registradas, después de iniciar sesión como administrador. No reemplaza una base que ya contiene expedientes.
- La copia descargable incorpora todas las fotografías mediante una descarga por bloques; el navegador necesita memoria suficiente para guardar el archivo. El respaldo completo también permanece almacenado en R2.
- La restauración desde la interfaz admite un archivo JSON de hasta 30 MB, 500 personas y 2.000 visitas. Conserva el administrador actual y la auditoría existente; importa los expedientes, visitas, fotografías, asignaciones, configuración y auditoría respaldadas. Las fotografías y los datos se verifican mediante SHA-256 antes de aceptar la copia.
- Esta entrega no incluye una herramienta de recuperación masiva para bases o fotografías que superen esos límites. Para ese volumen se necesita preparar una restauración administrada específica antes de depender de esta vía de recuperación.

Puedes verificar un JSON descargado sin modificar la aplicación:

```sh
node scripts/backup-verify.mjs /ruta/respaldo.json
```

La comprobación revisa integridad de datos y fotografías, referencias y visitas superpuestas. No sube el archivo a ningún servicio. Guarda una copia original antes de manipularlo.

Para un horario fijo independiente del uso se necesita configurar un ejecutor externo autorizado o un servicio de programación de la plataforma; esta entrega no asume un servicio externo ni incorpora credenciales. No expongas un endpoint sin autenticación para automatizar copias.

## Desarrollo local

Requisitos: Node.js 22.13 o superior, npm y Git. La aplicación usa React/Vinext, una base relacional D1 y almacenamiento privado R2. No requiere crear cuentas de servicios externos para la vista local.

Desde esta carpeta:

```sh
npm ci
npm run setup:local
```

`setup:local` construye la aplicación y aplica únicamente las migraciones pendientes mediante el registro de migraciones de Wrangler. No es necesario generar migraciones nuevas durante la instalación. El directorio `.wrangler/state` conserva la base y los archivos locales; no lo borres si necesitas esos datos.

Inicia el desarrollo:

```sh
npm run dev
```

Abre la dirección de loopback que aparezca en la terminal, normalmente `http://localhost:5173`. El entorno portable simula el inicio de sesión solo en desarrollo y en loopback. Usa `/signin-with-chatgpt?return_to=/` para entrar con la cuenta de prueba local. Esa simulación no se incluye en producción.

La base local y la alojada son diferentes. Las pruebas no escriben en producción y no requieren datos personales reales.

### Comprobaciones

```sh
npm test
npm run typecheck
npm run build
```

Las pruebas usan bases temporales, no la base de trabajo. Consulta el resultado de cada comprobación antes de publicar.

## Publicación

El archivo `.openai/hosting.json` identifica el Site y sus recursos. Conserva su identificador cuando publiques una versión nueva. No cambies la audiencia privada sin una decisión expresa del propietario.

El procedimiento Sites prepara una versión del código, aplica las migraciones pendientes y publica el Worker. Los recursos declarados D1 y R2 se conectan en el alojamiento. No copies credenciales en el repositorio, en el navegador ni en el manifiesto.

Las migraciones aplicadas son inmutables. Para cambios de esquema posteriores, agrega una migración nueva y verifica primero una copia local.

## Seguridad operativa

- Mantén el Site privado y completa su configuración antes de otorgar acceso a terceros.
- Revisa los correos y asignaciones al crear usuarios.
- Las fotos no utilizan enlaces públicos permanentes.
- Desactiva a los usuarios que ya no necesitan acceso.
- Conserva las copias fuera del equipo o cuenta que protege el original y prueba periódicamente una restauración en un entorno separado.
- No envíes copias ni datos personales a un repositorio Git.

## Estructura

- `app/`: interfaz y rutas de la aplicación.
- `lib/server/`: reglas, autorización, reportes y almacenamiento.
- `db/schema.ts` y `drizzle/`: modelo y migraciones.
- `tests/`: comprobaciones reproducibles.
- `.openai/hosting.json`: identidad y recursos del Site.
- `API-CONTRACT.md`: contrato de las operaciones para mantenimiento.

## Identidad visual
Nombre: Clamor Conecta. Logo original proporcionado por Clamor en el Barrio Panamá, sin alteraciones. Colores de marca: rojo #BD2229, blanco y carbón #242124. Los colores de estado conservan su significado.
