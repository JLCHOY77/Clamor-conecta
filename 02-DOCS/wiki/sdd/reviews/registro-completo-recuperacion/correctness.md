# Revisión independiente de la recuperación del registro

Candidata `dffd9ab15a24ac97374deff9a68e50b4e03956eb` comparada con `a165fa3c774d530af5b22755195f6d94eeee3fcb`. Veredicto de corrección limitado a la recuperación aprobada. Sin hallazgos en el cambio revisado.

## Límites revisados y evidencia

- **Correspondencia entre casilla, campos y valores originales.** En `app/dashboard.tsx:144–161`, el conjunto que se muestra en la casilla también se envía junto con los valores de la persona al abrir el editor. El selector de sucursal carga las fichas sin sustituir ese estado original. En `app/dashboard.tsx:231–233`, un cambio de alcance o de sucursal vuelve a montar la casilla inicialmente desmarcada. La prueba de Chromium de `tests/integration.test.mjs:349–389` desmarca la casilla al cambiar el alcance, luego realiza un envío real y comprueba que el JSON confirma únicamente ocupación con los valores esperados. El POST devuelve 200 y añade el motivo a la otra ficha.
- **Entrada inválida y corrección obsoleta.** Revisé las rutas multipart y `person.save` en `lib/server/api.ts:47–63` y `lib/server/actions.ts:14–16`. Ambas llegan a `saveRegistration`. En `lib/server/registration.ts:23–36`, se validan el número de propiedades, los campos permitidos y únicos, los tipos, la edad y el calendario. Después se compara el estado y el conjunto exacto de retiradas. En `tests/integration.test.mjs:579–610`, obtuvieron 400 la confirmación ausente o malformada y 409 una fecha guardada por la segunda edición, un campo de alcance distinto y un cambio de ocupación. El resultado incluye el aviso de recarga y reconfirmación. Los rechazos dejan iguales el expediente, las dos fichas y el conteo de auditoría.
- **Límite cuando ya no queda ningún campo por retirar.** La llamada de `lib/server/registration.ts:71` depende del booleano verdadero. Aunque una segunda edición ya haya retirado todos los campos observados, el estado actual o la cardinalidad del conjunto difieren y producen 409. Esta rama y la comparación aislada de una edad declarada distinta se comprobaron por traza estática. La regresión ejecutada cubre conjuntamente nueva fecha, cambio de edad declarada y alcance más amplio.
- **Corrección vigente, datos anteriores y rol.** La regresión que da 409 vuelve a enviar una confirmación con los valores actuales y recibe 200 en `tests/integration.test.mjs:611–616`. Conserva la fecha nueva, retira solo ocupación y añade un motivo a la ficha dependiente. La prueba de `tests/integration.test.mjs:531–576` también obtiene 200 al confirmar dos retiradas, conserva motivos históricos y confidenciales, y obtiene 403 para un operador con una o varias fichas. Una confirmación sin marcar, de tipo incorrecto o sin motivo exigido falla sin cambiar las fichas. Contrasté los tipos del GET de Personas y del bloqueo con la columna textual de nacimiento y la edad entera o nula de PostgreSQL.
- **Serialización y reversión.** Revisé `lib/server/registration.ts:39–91`, `lib/server/intakes.ts:34–44` y `db/postgres.ts:109–126`. La lectura bloquea la fila de la persona antes de calcular las retiradas y toda escritura de persona, fichas, auditoría y foto ocurre después de comprobar la confirmación. Los escritores de fichas toman el mismo bloqueo. Las excepciones salientes de la transacción disparan la reversión. La suite pasó la prueba existente de fallo de foto con reversión de persona, ficha y auditoría en PostgreSQL, además de las pruebas de rechazo sin escrituras de esta recuperación.

## Ejecución

```sh
env CLAMOR_PLAYWRIGHT=/Users/joseluis/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs CLAMOR_CHROMIUM='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node --import tsx --test --test-concurrency=1 tests/*.test.mjs
```

El primer intento en el entorno restringido falló al abrir puertos de `127.0.0.1` con `EPERM`. Con el permiso de ejecución local, el mismo comando finalizó con **168 aprobadas, 0 fallos y 0 omitidas**, con PostgreSQL temporal y Chromium. HEAD y árbol limpio verificados al terminar. Se revisó el cambio local sin tocar datos reales ni servicios de nube.

```json findings
[]
```
