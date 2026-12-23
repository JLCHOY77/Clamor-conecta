# Verificación de registro completo

## Alcance
Corrección solicitada de ficha PDF completa, obligatoriedad con excepciones justificadas, selección explícita de sucursal, tarjeta de Personas registradas y pertenencia por ficha o visita histórica. Base `08845627842aa34f5297133b569ee7c475da5b5d`. Sin alterar la cuenta ni el expediente del propietario.

## Evidencia local
- Se cotejaron visualmente las cuatro páginas del PDF local. Inventario independiente en `../analysis/registro-completo-campos.md`.
- RED en `/private/tmp/clamor-reg-red-browser.log`: guardado mínimo incompleto aceptado, sucursal oculta fichas/personas con salida, tarjeta no operable y ausencia de sucursal en el diálogo.
- Primera suite GREEN serial con PostgreSQL y Chrome: 160 pruebas, 160 aprobadas, 0 omitidas, en `/private/tmp/clamor-reg-serial.log`. Incluye tarjeta por ratón/teclado, validación nativa, guardado/recarga, cambio de sucursal, permisos y rollback.
- Capturas exclusivamente ficticias en `/private/tmp/clamor-reg-ui-capture/`. Inspección escritorio confirma selector de sucursal sin selección inicial. Captura móvil estable repetida e inspeccionada: modal opaco, campos y pie utilizables a390px.
- Suite final162/162 con0 omitidas en `/private/tmp/clamor-reg-serial-frozen.log`; typecheck y build:amplify finales aprobados (`/private/tmp/clamor-reg-typecheck-final.log`, `/private/tmp/clamor-reg-build-final.log`); diff check aprobado.
- Foto ficticia mayor de3MiB preparada a803831B en navegador; guardado/recarga y rechazo de reemplazo malformado conservando foto anterior. Archivo de salida local `foto-ficticia-preparada.jpg` reservado para comprobación AWS.
- Comando reproducible: `env CLAMOR_PLAYWRIGHT=/Users/joseluis/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs CLAMOR_CHROMIUM='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node --import tsx --test --test-concurrency=1 tests/*.test.mjs`.

## Entorno antes de publicar
- Cuenta del proyecto verificada; plan AWS FREE/ACTIVE.
- `amplifygen3 logs-config get`: AccessLogConfig y WafLogConfig nulos. Logs de base de datos habilitados, sin cambio durante esta tarea.
- Una persona real existente, sin visitas ni fichas, confirmada mediante totales de solo lectura. No eliminada ni rellenada por pruebas.
- Navegador del propietario no disponible por el conector. No se extrajeron sesiones ni contraseñas. La prueba UI usa navegador aislado con fixtures locales.
- La comprobación AWS usará cuentas, sucursales y expedientes ficticios propios. Su limpieza conserva la auditoría inmutable; no desactiva triggers ni borra historia de acciones.

## Estado previo a recuperación
PanelR1:7should-fix confirmados y corregidos. PanelR2:5grupos confirmados y corregidos. Suite final167/167,0 omitidas en `/private/tmp/clamor-reg-r3-alpha-serial.log`, tipos/build finales aprobados. PanelR3 detectó L60 bloqueante, confirmado independientemente, pese a suite verde: confirmación desactualizada puede borrar un dato compartido nuevo. Propietario autorizó expresamente una recuperación acotada y validación independiente; registrada con `review ledger recover`, en curso. Publicación sigue detenida hasta resultado aprobado. No se hizo push ni despliegue ni se ejecutó smoke AWS. Esta evidencia local no acredita una versión publicada.

## Recuperación local aprobada
Fuente dffd9ab15a24ac97374deff9a68e50b4e03956eb.168/168 con0 omitidas; tipos/build/diffcheck aprobados. Tres lentes independientes ejecutaron cada una la suite completa y concluyeron0 hallazgos. L60 cerrado mediante `recovery-result passed`; envío real de casilla también resuelve L63. Informes en `../reviews/registro-completo-recuperacion/`. Ninguna comprobación local se presenta como prueba de la versión en AWS. Publicación y recorrido remoto pendientes.
