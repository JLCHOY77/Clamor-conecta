# Revisión de pruebas | Clamor Conecta, segunda ronda

Estado revisado `4c3dc4372375d10d92c28a7517492ad797657878c7a4f331b52ec6ae2a8f405e`. Verifiqué los 68 archivos del archivo de fuentes contra el manifiesto. Alcance limitado al diff de la segunda ronda y a sus llamadas y pruebas vigentes. Este registro se preparó sin consultar el resultado del implementador.

## Comprobaciones

- AC7, ruta HTTP y errores. Seguí el envío del panel hasta el cliente de carga, la ruta POST de Next, `handleRequest` y la validación de la copia. Contrasté el caso de archivo inválido que se prueba con el manejador llamado directamente y la integración HTTP, que usa la ruta multipart anterior. El fallo está en el punto que ninguna de esas dos pruebas atraviesa.
- AC7, transporte y orden. Revisé los límites, índices, cancelación, integridad y orden desde el cliente hasta PostgreSQL. En una copia temporal cambié el corte del índice 1 para enviar de nuevo el primer bloque. Las dos pruebas del cliente siguieron pasando. Con bloques de un MiB identificados por bytes 65 y 66 observé que la versión alterada envió 65 y 65.
- AC3/4/7, alta y restauración de ficha. Inspeccioné los campos, la validación de PNG, el guardado HTTP, la lectura persistida, la revocación y la comparación después de restaurar. La comparación entre ambas bases sí detecta cambios entre objetos persistidos. El uso de la misma firma en cinco puestos deja libre la identidad de cada firmante, y el tamaño agregado permite omitir nombres o datos familiares.
- AC6, revocación de foto. La prueba integrada crea un expediente sin visita, carga una foto como operador y verifica un rechazo después de perder el acceso. Leí la llamada real y la protección de autoría. No encontré un fallo funcional demostrado en ese cambio.
- AC5, referencia del PDF. Seguí el render condicional por permiso y confirmé que las aserciones nuevas observan rótulos visibles y su ausencia sin permiso.
- AC8, nombres y migraciones. Contrasté la convención de prefijo con ambos archivos SQL y revisé los casos de migración ya aplicada, rollback y aplicación concurrente. Las pruebas de carga dependen de las dos tablas de la segunda migración. El chequeo local de nombres no acredita la ejecución en Amplify.

Ejecuté 10 pruebas dirigidas de configuración, formulario y cliente de restauración en la copia exacta. Pasaron las 10. La prueba del mutante se ejecutó aparte. La conclusión HTTP proviene del rastreo de código. No repetí la batería PostgreSQL, typecheck ni el build.

```json findings
[
  {
    "lens":"tests",
    "severity":"should-fix",
    "file":"lib/server/api.ts",
    "line":42,
    "claim":"La ruta de restauración fragmentada deja escapar los errores de la operación y pierde la respuesta JSON que necesita el panel.",
    "failure_scenario":"Un administrador activo y del mismo origen selecciona un archivo JSON que contiene solamente {} en un destino inicializado sin expedientes. Las llamadas start y chunk terminan bien. Finish rechaza internamente el respaldo con estado 400, pero la exportación POST de Next recibe una promesa rechazada y el panel no recibe el 400 JSON con el motivo. La prueba directa espera precisamente el rechazo, y la prueba HTTP de restauración usa /api/restore.",
    "evidence":"if(path.startsWith('/api/restore-upload/')&&req.method==='POST')return handleRestoreUpload(req,u,path.slice('/api/restore-upload/'.length));",
    "class":"implementation",
    "criterion":"AC7, rechazo válido y verificable en la ruta normal de restauración"
  },
  {
    "lens":"tests",
    "severity":"should-fix",
    "file":"tests/restore-upload-client.test.mjs",
    "line":8,
    "claim":"La prueba del cliente verifica el índice y las longitudes de los fragmentos, pero acepta que un fragmento tenga los bytes de otro.",
    "failure_scenario":"Un archivo válido de más de 6 MiB contiene bytes distintos en los dos primeros bloques. Si el corte del bloque 1 vuelve a usar los bytes del bloque 0, conserva número de solicitudes, índice, tamaño y motivo. Las dos pruebas del cliente pasan y la prueba del servidor arma sus propios bloques; al usar el panel, la restauración rechaza el archivo reconstruido por JSON o por integridad. En una copia alterada observé que dos bloques con primeros bytes 65 y 66 se enviaron como 65 y 65, con ambas pruebas del cliente en verde.",
    "evidence":"if(url.includes('/chunk?')){assert.equal(new URL('https://app.test'+url).searchParams.get('index'),String(index++));assert.ok(init.body.size<=1024*1024);size+=init.body.size;return Response.json({ok:true});}",
    "class":"test",
    "criterion":"AC7, conservación del contenido de la copia de extremo a extremo"
  },
  {
    "lens":"tests",
    "severity":"nit",
    "file":"tests/integration.test.mjs",
    "line":312,
    "claim":"La prueba de las cinco firmas usa un solo contenido para todos los firmantes y no distingue una firma intercambiada.",
    "failure_scenario":"Un expediente contiene un PNG rojo para la firma del seminarista y un PNG azul para la del director. Un intercambio de esos dos campos al restaurar alteraría ambos registros, pero con las cinco firmas idénticas de la prueba el objeto restaurado seguiría siendo profundamente igual al original. Las demás pruebas cubren un PNG inválido y campos de texto, sin distinguir firmantes.",
    "evidence":"for(const key of ['participant_signature','director_signature','commitment_signature','guardian_signature','representative_signature'])general[key]=signature;",
    "class":"test",
    "criterion":"AC3 y AC7, preservación de la asociación de cada firma al campo de su firmante"
  }
]
```
