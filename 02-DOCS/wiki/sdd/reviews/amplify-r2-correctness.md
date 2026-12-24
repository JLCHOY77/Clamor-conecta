# Revisión independiente de corrección, ronda 2

Estado `4c3dc4372375d10d92c28a7517492ad797657878c7a4f331b52ec6ae2a8f405e`. Se verificó la suma del manifiesto y que los 68 archivos del archivo tar y del directorio de trabajo coincidieran con él. Alcance limitado a `/private/tmp/clamor-review-round2.diff`. No se consultaron conclusiones del constructor.

## Comprobaciones

- La prueba del preparador registra ambas migraciones reales, vuelve a ejecutar sin cambios, conserva datos, serializa dos ejecutores y rechaza una migración modificada. Los casos negativos rechazan host externo, parámetros alternativos, contexto Amplify y nombre SQL incorrecto. Una segunda migración que falla revierte tanto la primera como el registro. El renombre de la migración base conserva el contenido SQL.
- La integración deniega a una cuenta convertida a Consulta sin sucursales la foto de su expediente anterior. La misma cuenta sí pudo subirla como Operador asignado antes de la revocación.
- La ficha con cinco firmas supera el límite anterior de 400 000 caracteres y se conserva en la restauración. La integración compara datos generales y confidenciales tras recuperar la copia, verifica una consulta de antecedentes autorizada y la deniega al revocar el permiso o cambiar de sucursal. La prueba de interfaz oculta la referencia original cuando falta permiso.
- El cliente divide una copia de más de 8 MiB y deja de cargar y solicita cancelar tras fallar un fragmento. El servidor recupera una copia de más de 6 MiB y elimina los fragmentos. Rechaza otra cuenta propietaria, un tamaño inválido, una carga vencida, un permiso revocado, fragmentos incorrectos y la finalización incompleta. Admite repetir bytes idénticos. Un error forzado durante la escritura revierte los expedientes y conserva los fragmentos.
- `node --import tsx --test tests/amplify-config.test.mjs tests/intake-ui.test.mjs tests/prepare-local.test.mjs tests/restore-upload-client.test.mjs tests/restore-upload-server.test.mjs tests/integration.test.mjs` pasó 53 de 53 con PostgreSQL temporal. El conjunto de carga llama directamente a `handleRestoreUpload()` y no ejercita la traducción de errores en `handle()`.
- La ruta real `handle()` con identidad de prueba y PostgreSQL temporal devuelve 200 al inicializar y 403 JSON al enviar un origen ajeno. Para una carga con `{size:0}` y origen válido, la misma ruta lanza `ApiError` 400 sin devolver `Response`. Chrome con el `Referrer-Policy` de esta ronda envía el origen correcto al usar `fetch` desde la misma página y recibe 200 al iniciar una carga válida. El segundo arranque dejó aflorar el mismo rechazo sin capturar al existir una carga pendiente.
- La decodificación de una `File` con marca UTF-8 inicial elimina la marca en la implementación anterior. La nueva decodificación la conserva y `JSON.parse` lanza `SyntaxError`. El generador normal de copias no escribe esa marca.

```json findings
[
  {
    "lens": "correctness",
    "severity": "should-fix",
    "file": "lib/server/api.ts",
    "line": 42,
    "claim": "Los rechazos asíncronos de la nueva ruta de carga eluden el manejador de errores JSON.",
    "failure_scenario": "Con administrador activo y origen permitido, POST /api/restore-upload/start con {\"size\":0} hace que handle() rechace un ApiError 400 en vez de devolver Response JSON 400. Una carga previa también hace rechazar el ApiError 409. La ruta Next exporta handle directamente y el cliente intenta decodificar JSON para comunicar el motivo.",
    "evidence": "if(path.startsWith('/api/restore-upload/')&&req.method==='POST')return handleRestoreUpload(req,u,path.slice('/api/restore-upload/'.length));",
    "class": "regression",
    "criterion": "AC7 y contrato HTTP de errores de la restauración"
  },
  {
    "lens": "correctness",
    "severity": "nit",
    "file": "lib/server/files.ts",
    "line": 271,
    "claim": "La ruta de compatibilidad pierde soporte para una copia JSON UTF-8 que contiene la marca inicial de orden de bytes.",
    "failure_scenario": "Un administrador restaura en un destino vacío una copia descargada válida que se guardó localmente con el mismo JSON y una marca UTF-8 EF BB BF al inicio. La versión anterior elimina la marca al leer File.text(). La nueva falla con 400 antes de validar, aunque la copia conserva el mismo contenido JSON e integridad.",
    "evidence": "try { parsed=JSON.parse(Buffer.from(bytes).toString('utf8')); } catch { fail(400,'El respaldo no contiene JSON válido.'); }",
    "class": "regression",
    "criterion": "AC7 y compatibilidad de POST /api/restore"
  }
]
```
