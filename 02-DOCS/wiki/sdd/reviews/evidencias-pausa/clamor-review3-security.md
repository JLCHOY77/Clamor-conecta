# Revisión ciega de seguridad y privacidad

Estado 3. El archivo de código coincide con las 68 entradas del manifiesto `322a01ed16f2da1ef5d3ffbf489ef6611f018cdfdda3a6f4bddbc9fd78f27413`. El cambio de 113 líneas afecta cinco archivos frente al estado 2. Contrato de revisión AC6 y AC7, y método de demostración en el análisis aprobado.

## Rutas examinadas

- Acceso a fotos. `app/api/[[...path]]/route.ts` expone `handle` como GET y POST. `lib/server/api.ts:41,58-62` carga el usuario y despacha a `photo`. `lib/server/files.ts:39-49` importa y ejecuta `personAccess` antes de leer una foto y exige un permiso de escritura adicional antes de procesar una sustitución. `lib/server/core.ts:36-39,87-94` relee las asignaciones en cada petición. En `core.ts:93`, la autoría solo concede acceso al operador asignado cuando el expediente carece tanto de visitas como de fichas. Para un expediente con ficha y sin visitas, la reasignación a otra sucursal excluye al autor en la siguiente petición. Una visita sin anular o una ficha de una sucursal asignada conserva el acceso autorizado. `tests/integration.test.mjs:216-226` crea el expediente y la foto, agrega la ficha, reasigna al operador y comprueba los rechazos 403. También revisé el origen de la prueba de autoría en `lib/server/actions.ts:40` y el llamado a `personAccess` en `lib/server/intakes.ts:1,5-8,23-30`.
- Errores de carga del respaldo. `lib/server/api.ts:1,41-42,72-75` espera la promesa de `handleRestoreUpload` dentro del bloque de manejo de errores. `lib/server/restore-upload.ts:24-29,46-49,63-68` exige administrador activo y restringe cada carga al usuario propietario. `lib/server/core.ts:23,76-85` convierte las excepciones tipadas en JSON sin caché y devuelve mensajes genéricos para errores de base de datos. La respuesta de rechazo por rol o formato contiene el mensaje fijo de la aplicación. `lib/restore-upload.ts:3-6,14-15` consume ese JSON y cancela la carga ante un fallo de fragmento o finalización. Revisé las pruebas HTTP en `tests/integration.test.mjs:329-338` y las de propietario, revocación y reversión en `tests/restore-upload-server.test.mjs:22-44,57-75`.
- Validación del respaldo. `lib/server/files.ts:258-278` comparte `restoreFromBytes` entre la carga directa y la fragmentada. La línea 271 descarta una sola marca BOM inicial, el prefijo opcional de codificación UTF-8. Conserva el límite de tamaño, la validación completa del respaldo, la comprobación de administrador y el requisito de destino sin expedientes. `tests/integration.test.mjs:312-327,349-382` comprueba cinco firmas distintas, permisos confidenciales, restauración con la marca inicial, coincidencia de datos y bytes de fotos, y cuentas importadas inactivas. `tests/restore-upload-client.test.mjs:4-17` comprueba los bytes de cada fragmento y que un fallo detenga la finalización.

## Evidencia ejecutada

`node --test tests/restore-upload-client.test.mjs` pasó sus dos pruebas sobre los archivos del estado 3 extraídos en un directorio temporal. La integración HTTP y PostgreSQL se revisó por lectura. La integración usa `scripts/backup-verify.mjs` en `tests/integration.test.mjs:13`. La dependencia forma parte de la base Git `dffc6812f8cd6a326e608bc293146d97e42b6506` sobre la que se aplican los archivos de la revisión. Verifiqué que la copia en el espacio de trabajo coincide con esa base mediante el hash `865647411fa58b68b2c44264aad069ce12457adc2795febf97e6a89aecae3c00`.

## Veredicto

Sin hallazgos de seguridad o privacidad atribuibles al cambio revisado.

```json findings
[]
```
