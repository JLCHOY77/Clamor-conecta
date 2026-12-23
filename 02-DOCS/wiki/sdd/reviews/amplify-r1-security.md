# Revisión ciega de seguridad y privacidad

Estado revisado `1624561f17f125b8d88a3e63f3a9f216905387d2d3d6c7c7a51ac80a43093cad`. Verifiqué los 57 hashes de la instantánea contra el manifiesto. Durante la revisión cambiaron `package.json` y `tests/prepare-local.test.mjs` en el árbol de trabajo. Los demás archivos del manifiesto seguían coincidiendo al cerrar la revisión. Para identificar cambios usé la base Git `dffc6812f8cd6a326e608bc293146d97e42b6506`.

## Superficies examinadas

- Seguí el inicio, recuperación, salida y aprovisionamiento desde `app/login/page.tsx` y `lib/auth-client.ts` hasta el SDK fijado, el adaptador de servidor, la configuración Better Auth y `/api/state`. Revisé la autorización del propietario, la verificación de correo, la sesión y lo que pueden registrar los servicios. Contrasté `tests/auth.test.mjs`, `tests/auth-admin.test.mjs` e `integration.test.mjs`.
- Seguí la petición de ficha, su escritura, sus lectores y la exportación por `api.ts`, `intakes.ts`, `actions.ts`, `core.ts`, `queries.ts` y `reports.ts`. Los antecedentes salen por la lectura autorizada y la copia integral del administrador. La auditoría ordinaria de ficha guarda identificadores, sucursal e indicador de cambio. El permiso confidencial por sí solo no aporta escritura ni exportación. Revisé `intakes-api.test.mjs` y las pruebas de roles y exportación.
- Seguí la interfaz de fotos hasta `personAccess`, el procesador de JPG/PNG/WebP, la tabla binaria y sus encabezados de respuesta. Revisé la foto antes de la primera visita, la revocación sin desactivar la cuenta, la separación de sucursal y la actualización atómica. Contrasté `files-postgres.test.mjs`, `files-photo-processing.test.mjs` e `integration.test.mjs`.
- Seguí los controles de copia por `downloadBackup` y `restore`. Revisé administración, historial, credenciales, tamaño de carga, consistencia y conservación de datos de un archivo generado por la aplicación. Contrasté `files-policy.test.mjs`, `files-postgres.test.mjs` y las cuotas publicadas de AWS.
- Seguí los datos de entrada hacia PostgreSQL, el procesamiento de imagen y React. Revisé los parámetros enlazados en SQL, campos de imagen permitidos, controles de carga, control de origen, cabeceras privadas, y los permisos directos para los roles anon y authenticated. Revisé las funciones SQL privadas, RLS, configuración de build y ejemplos de entorno. Los dos valores que el código coloca en el navegador son la URL del backend y su clave publicable. No identifiqué una ruta nueva de SQL dinámico controlado por el usuario. No trasladé a esta revisión deficiencias heredadas que el cambio no creó.
- Ejecuté localmente 18 comprobaciones enfocadas de identidad, administración de cuentas, fotos, copia, validación de fichas y límite de JSON. Todas pasaron. Comprobé aparte que el validador de la aplicación permite una ficha serializada de 405.743 caracteres con sus cinco firmas PNG. No ejecuté un despliegue ni inicié sesión en AWS. Los resultados dependientes del alojamiento son trazas de fuente y documentación oficial.

## Hallazgos

```json findings
[
  {
    "lens": "security",
    "severity": "blocker",
    "class": "implementation",
    "criterion": "AC6",
    "file": "lib/server/core.ts",
    "line": 93,
    "claim": "La excepción por autoría de un expediente mantiene acceso a una foto privada tras retirar todos los permisos de sucursal y pasar la cuenta a Consulta.",
    "failure_scenario": "Un operador activo crea una persona con foto antes de registrar su primera visita. El administrador conserva activa la cuenta, la cambia a Consulta y le quita todas las sucursales. En la siguiente consulta de la persona ya conocida, personAccess acepta la autoría sin comprobar el rol actual, y photo() responde HTTP 200 con los bytes aunque no quede ninguna asignación.",
    "evidence": "const creator=await first(\"SELECT 1 FROM audit a WHERE a.entity='people' AND a.entity_id=? AND a.action='person.create' AND a.user_id=? AND NOT EXISTS(SELECT 1 FROM visits WHERE person_id=?)\",[id,u.id,id]);"
  },
  {
    "lens": "security",
    "severity": "should-fix",
    "class": "implementation",
    "criterion": "AC1",
    "file": "lib/auth-client.ts",
    "line": 8,
    "claim": "El inicio de sesión deja la credencial de una cuenta autorizada accesible a JavaScript en el origen de la aplicación.",
    "failure_scenario": "Un administrador inicia sesión en la URL Amplify desplegada, cuyo backend usa otro host. El SDK guarda la credencial válida en una cookie escrita por JavaScript y legible desde la página. Secure, SameSite, la validación de usuario y el prefijo __Host no impiden que un script que ya se ejecuta en ese origen la lea.",
    "evidence": "client=createClient(url,key,{auth:{sessionStore:'cookie',locale:'es'}});"
  },
  {
    "lens": "security",
    "severity": "should-fix",
    "class": "implementation",
    "criterion": "AC1",
    "file": "app/login/page.tsx",
    "line": 12,
    "claim": "El flujo de recuperación lleva una credencial vigente a una URL que puede quedar guardada en el registro de acceso de Amplify.",
    "failure_scenario": "Una cuenta autorizada abre su enlace de recuperación en producción con el registro de acceso estándar de Amplify y la petición resulta seleccionada para registro. Amplify dirige al navegador a /login con la credencial temporal en la query, que se registra antes de que el efecto de React limpie la URL. La política same-origin permite además que el navegador envíe la URL original como referer en peticiones al mismo origen.",
    "evidence": "const r=await auth.requestPasswordReset({email:String(data.get('email')),redirectTo:window.location.origin+'/login'});if(r.error)throw new Error('No se pudo solicitar el enlace. Intenta nuevamente.');"
  },
  {
    "lens": "security",
    "severity": "blocker",
    "class": "implementation",
    "criterion": "AC7",
    "file": "lib/server/files.ts",
    "line": 260,
    "claim": "La restauración manual requiere una sola carga que supera el límite fijo de Amplify con un respaldo pequeño respecto al volumen aprobado.",
    "failure_scenario": "Un administrador intenta recuperar un destino vacío desde una copia integral con 20 fotos válidas de 300 KiB. Solo el base64 de las fotos ocupa 8.192.000 bytes. El navegador envía un multipart único y la plataforma rechaza el cuerpo antes de llamar al código de restauración, aunque cumple el límite de 128 MiB de la aplicación.",
    "evidence": "const form=await boundedForm(req,MAX_BACKUP+1024*1024);"
  },
  {
    "lens": "security",
    "severity": "should-fix",
    "class": "implementation",
    "criterion": "AC7",
    "file": "lib/server/files.ts",
    "line": 208,
    "claim": "Una ficha que el sistema valida y respalda puede hacer que la restauración rechace el archivo completo.",
    "failure_scenario": "Un expediente guarda las cinco firmas de la ficha como PNG válidos de aproximadamente 60,8 KB. El validador real produce 405.743 caracteres y permite guardar la ficha dentro del máximo de petición de 1 MiB. La copia la incluye y la restauración devuelve HTTP 400 antes de escribir porque general_json supera su máximo de 400.000 caracteres.",
    "evidence": "row.general_json = JSON.stringify(await validateGeneral(jsonField(row.general_json,'Ficha',400000)));"
  }
]
```

La regresión de foto nace en la excepción nueva de `personAccess`. El código anterior exigía una visita visible a una cuenta Consulta. `api.ts:56–60` llega a `files.ts:39–47` luego de recargar la cuenta, y la excepción de autoría elude esa recarga de sucursales. La prueba de integración comprueba la revocación en listados y la foto de una persona exclusivamente ajena. La prueba de fotos comprueba un usuario de otra sucursal con identificador distinto. Ninguna cubre al autor después de revocar su asignación.

El SDK `@aws-amplifygen3/auth-js` 1.0.0 fija `httpOnly: false` y escribe la cookie del modo token con `document.cookie`. El lector en el servidor acepta esa misma credencial para verificar al usuario. Las pruebas de identidad simulan `getUser` y no prueban atributos de navegador. La documentación también describe el inicio desde la aplicación de servidor con una cookie HTTP-only. [AWS User sessions](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-sessions.html), [AWS Server-side rendering](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-server-side.html).

AWS añade el token al redirigir a la URL de recuperación. Su registro documenta query y referer, con muestreo predeterminado en producción. La limpieza de la URL ocurre tras la carga inicial. Las pruebas de Auth verifican identidad y aprovisionamiento y no recorren el enlace de recuperación. [AWS Email and password](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-password.html), [AWS Amplify access logs](https://docs.aws.amazon.com/amplify/latest/userguide/using-access-logs.html).

La interfaz entrega un único archivo a `/api/restore`. `api.ts:66–67` pasa al lector de carga, y `files-postgres.test.mjs:69–116` cubre una persona y una foto con llamada local sin la puerta de entrada de Amplify. AWS documenta 6 MB por invocación SSR y la prueba de cinco firmas pasó por el mismo `validateGeneral` que importa el guardado en `intakes.ts:26–30`. La prueba de respaldo no incluye firmas. [AWS Amplify quotas](https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.html).

Observación de puesta en marcha para la revisión de corrección. El archivo original se llama `migrations/0001_clamor.sql`. AWS documenta un prefijo UTC obligatorio de 14 dígitos, y la prueba PostgreSQL aplica archivos directamente sin el validador de nombres de Amplify. [AWS Tables and migrations](https://docs.aws.amazon.com/amplify/latest/userguide/backend-data.html).
