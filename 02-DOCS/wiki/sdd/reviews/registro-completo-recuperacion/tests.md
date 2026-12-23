# Validación independiente de la recuperación del registro

**Lente de pruebas. Sin hallazgos en la recuperación acotada.**

Candidata `dffd9ab15a24ac97374deff9a68e50b4e03956eb`. Alcance limitado a la diferencia con `a165fa3c774d530af5b22755195f6d94eeee3fcb` y sus regresiones causales, según el contrato humano y el plan aprobado. Registro independiente previo a toda comparación con el veredicto del autor.

## Comprobación ejecutada

```sh
env -u CLAMOR_REG_UI_CAPTURE \
  CLAMOR_PLAYWRIGHT=/Users/joseluis/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs \
  CLAMOR_CHROMIUM='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  node --import tsx --test --test-concurrency=1 tests/*.test.mjs
```

168 pruebas aprobadas, 0 fallidas y 0 omitidas. Chromium y PostgreSQL temporal se ejecutaron. El primer intento recibió `EPERM` al abrir el puerto local de PostgreSQL. El reintento con permiso local salió con código 0 en 35 segundos. Se desactivó la captura opcional de pantallas. La salida aprobada quedó en `/private/tmp/clamor-reg-recovery-suite-local.log`. Se verificó que el árbol de trabajo quedó limpio.

## Casos revisados

- **AC4 y AC5 · Cambio entre ediciones.** En `tests/integration.test.mjs:579`, A conserva edad declarada 32 sin fecha y confirma solo retirar ocupación. B guarda el nacimiento ficticio el 2 de febrero de 1990. El envío de A devuelve 409 con aviso de recarga y reconfirmación. La consulta de control compara la fila completa de persona, las filas de ambas fichas generales y el conteo de auditoría antes y después. La fecha nueva se conserva.
- **AC4 · Alcance y valores por separado.** En `tests/integration.test.mjs:605`, un conjunto distinto con valores actuales devuelve 409. En las líneas 607–610, solo cambia la ocupación conocida y el mismo alcance confirmado devuelve 409. En las líneas 611–616, la confirmación actualizada devuelve 200, conserva la fecha y propaga el motivo de ocupación a la segunda ficha.
- **AC4 · Formato y permisos.** En `tests/integration.test.mjs:602` se rechaza con 400 la confirmación sin estado original, nula, con campos repetidos, edad como texto o fecha imposible. En las líneas 550–559 se observan 403 para operador con una o varias fichas, 409 sin booleano afirmativo válido y 400 sin el motivo requerido. La comprobación de formato usa `validDate` de `lib/server/core.ts:64`.
- **AC5 · Bloqueo y persistencia.** El POST multipart y `person.save` ejecutan `saveRegistration` por `lib/server/api.ts:49`, `lib/server/registration.ts:20` y `lib/server/actions.ts:15`. La comprobación en `lib/server/registration.ts:71` se ejecuta dentro de la transacción después de bloquear la fila con `FOR UPDATE` en `lib/server/intakes.ts:41` y antes de actualizar persona, fichas y auditoría. `intake.save` usa el mismo bloqueo y guarda la ficha según los valores básicos persistidos. La prueba previa de fallo PostgreSQL al guardar una foto sigue comprobando la reversión conjunta. La prueba de corrección válida en `tests/integration.test.mjs:564–577` compara las fichas y antecedentes y comprueba que la auditoría de persona no duplica el motivo.
- **AC7 · Casilla y contrato de navegador.** En `tests/integration.test.mjs:349–389`, Chromium demuestra que la casilla empieza desmarcada, se reinicia al cambiar el alcance y envía una confirmación válida. Se verifica el multipart que recibió el manejador, con la ocupación original, fecha, edad y alcance esperados, además del 200 y la actualización de fichas. El ensayo conserva también la comprobación de cierre inmediato y que la consulta de detalle demorada deja abierta la navegación posterior. La identidad se simula en la integración. El formulario, el manejador y PostgreSQL son reales.

La suite prueba cambios de edad junto con la incorporación de una fecha. La comparación de un cambio aislado de edad y la comprobación cuando ya desapareció el retiro se verificaron por lectura en `lib/server/registration.ts:33–35,71`. La evidencia de navegador comprueba el envío de una retirada de ocupación. La retirada de fecha se comprueba en el servidor. Esta validación cubre la recuperación local y el commit citado. El recorrido en la vista previa de AWS corresponde a la fase de publicación.

```json findings
[]
```
