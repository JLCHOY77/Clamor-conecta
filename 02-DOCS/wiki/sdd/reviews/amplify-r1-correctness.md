# Revisión de corrección

Estado revisado SHA-256 `1624561f17f125b8d88a3e63f3a9f216905387d2d3d6c7c7a51ac80a43093cad`. Los 57 archivos del manifiesto coinciden en la copia aislada, reconstruida desde `dffc6812f8cd6a326e608bc293146d97e42b6506` y la instantánea asignada. La copia de trabajo activa ya tenía diferencias en `package.json` y `tests/prepare-local.test.mjs` al comprobar el manifiesto.

## Registro de los casos revisados

- AC1. Seguí la sesión del formulario de acceso hasta la cookie del SDK y la consulta de identidad en cada petición. Revisé el inicio sin sesión, el propietario definido y verificado, otro usuario autenticado, cuentas inactivas, duplicados y el flujo de alta y recuperación de cuenta. Contrasté la configuración con los valores predeterminados de correo y registro de Amplify y verifiqué el alcance de las pruebas de identidad simulada.
- AC2. Seguí la cédula normalizada y los intervalos desde las acciones de la aplicación hasta los disparadores y restricciones PostgreSQL. Comparé ingresos simultáneos, intervalos adyacentes, fechas con offsets, intervalos vacíos, el último administrador y la auditoría condicional con la suite de integración y las pruebas SQL. Revisé los filtros por día y los límites del informe en hora de Panamá.
- AC3–AC5. Revisé la apertura de la ficha en el expediente, el catálogo de campos y ayudas, controles de firma, validación del servidor, referencias originales, separación de antecedentes, revocación y acceso de lectura frente a escritura. Inspeccioné la prueba de formularios y las solicitudes de ficha para propietario, responsable autorizado y otra sucursal.
- AC6. Revisé archivos aceptados y rechazados, recodificación y metadatos, acceso directo por expediente, sustitución simultánea, fallo de auditoría y ausencia de bytes en el registro operativo.
- AC7. Seguí el respaldo desde la descarga de una vista consistente hasta la restauración, incluidos formato, cantidades, tamaño transportable, destino vacío, límites de los datos de la ficha, integridad, fotos, privilegios recuperados y error transaccional. Usé las pruebas de restauración como controles de entrada válida y de rechazo antes de guardar.
- AC8. Comprobé el paquete de Next y la configuración de Amplify, las restricciones de la base administrada y el registro de migraciones repetidas. Contrasté el rol de la conexión gestionada, la extensión usada y el límite de carga anterior a las rutas Next con la documentación de AWS. La revisión no despliega recursos ni prueba correo real.

## Evidencia de ejecución

- En la instantánea, `npm run typecheck -- --incremental false` y `npm run build:amplify` terminaron con código 0. El adaptador empaquetó las rutas `/`, `/api/[[...path]]` y `/login`.
- La instantánea obtuvo 86 pruebas aprobadas y 1 fallo de carga. Su `scripts/prepare-local.mjs` todavía era el script Wrangler y `tests/prepare-local.test.mjs:7` ya importaba `migrateLocal`, que no existía en ese script. El archivo del script apareció en el tar pero quedó fuera del manifiesto. La primera ejecución independiente en la copia de trabajo con el migrador actualizado obtuvo 90 pruebas aprobadas. Esa diferencia no prueba la integración en AWS.
- Las pruebas positivas y negativas incluyeron registro permitido y segunda entrada rechazada, ingreso adyacente permitido y superpuesto rechazado, propietario configurado y terceros rechazados, responsable de la sucursal autorizado y revocado, imágenes válidas y adulteradas, copia pequeña recuperable en una base vacía y copia inválida rechazada sin cambios.
- Revisé las cuatro páginas del PDF enlazado por la especificación. La página 2 conserva la tabla de causas pendientes y en la última línea del apartado D figura «SECTORIO». La interfaz implementada se limita a renderizar el arreglo de campos de `lib/intake-fields.ts`, y `validateConfidential` admite solo sus claves.

## Hallazgos

```json findings
[
  {
    "lens": "correctness",
    "severity": "blocker",
    "file": "migrations/0001_clamor.sql",
    "line": 1,
    "class": "IMPLEMENTATION",
    "criterion": "AC8",
    "claim": "Amplify Gen 3 rechazará el nombre de la única migración antes de aplicar el esquema PostgreSQL.",
    "failure_scenario": "En el primer despliegue autorizado a un backend Amplify Gen 3 vacío, el cargador de migrations/ recibe 0001_clamor.sql y rechaza el archivo. AWS exige <14-digit timestamp>_<description>.sql. El esquema no estará disponible para la inicialización.",
    "evidence": "Ruta migrations/0001_clamor.sql, encabezado exacto de la migración nueva: -- Clamor Conecta: PostgreSQL17. Application access goes through server APIs. tests/helpers/postgres.mjs:38-40 solo selecciona el sufijo .sql y ejecuta PostgreSQL directamente. Error de nombre documentado en https://docs.aws.amazon.com/amplify/latest/userguide/backend-data.html."
  },
  {
    "lens": "correctness",
    "severity": "blocker",
    "file": "lib/server/files.ts",
    "line": 260,
    "class": "IMPLEMENTATION",
    "criterion": "AC7",
    "claim": "La restauración por una sola solicitud a Amplify falla para copias ordinarias del volumen previsto.",
    "failure_scenario": "Un administrador descarga una copia válida de 20 expedientes con fotos comprimidas de 350 KiB cada una. Las fotos codificadas en base64 suman unos 9,56 MB antes del JSON. Al restaurarla en una instalación vacía, dashboard.tsx:77 envía toda la copia en un solo POST multipart a /api/restore. Amplify admite hasta 6 MB por invocación HTTP y rechaza el cuerpo antes de ejecutar la ruta. El archivo cumple los límites informados en la interfaz y ninguna foto excede 400 KiB.",
    "evidence": "const form=await boundedForm(req,MAX_BACKUP+1024*1024); El adaptador expone app/api/[[...path]]/route.ts y api.ts:66-67 delega en restore. tests/files-postgres.test.mjs:17,107-116 usa una solicitud en memoria con una sola foto y omite el límite del alojamiento. Cuota no ajustable: https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.html."
  },
  {
    "lens": "correctness",
    "severity": "should-fix",
    "file": "lib/intake-fields.ts",
    "line": 15,
    "class": "IMPLEMENTATION",
    "criterion": "AC5",
    "claim": "La ficha omite casillas explícitas de la referencia original al agruparlas en notas libres.",
    "failure_scenario": "Un administrador abre la ficha para contrastar la página 2 del PDF. La tabla original de causas pendientes muestra Deuda, Juicio, Policía y Ajuste de cuenta, pero la interfaz solo muestra un texto libre con los tres primeros y «otras». Tampoco se conserva como referencia el rótulo literal SECTORIO del apartado D. El administrador no puede consultar las casillas originales aprobadas al cotejar ambos formularios.",
    "evidence": "{key:'pending_causes',label:'Causas pendientes (deuda, juicio, policía u otras)',type:'textarea'}, y en la línea 21 un único conduct_notes. IntakeDocument, app/components/intake-form.tsx:103-107, solo representa confidentialFields; validateConfidential, lib/intake-validation.ts:54-60, define su lista por ese mismo catálogo. tests/intake-ui.test.mjs:30-41 comprueba presentación por permiso, no la referencia de la página 2."
  }
]
```

Veredicto para la instantánea revisada: bloqueada por AC7 y AC8. La comparación con la copia de trabajo se limita al migrador local actualizado y su suite. El nombre de la migración, el envío de la restauración en un POST y el catálogo de la ficha se evaluaron sobre la instantánea identificada.
