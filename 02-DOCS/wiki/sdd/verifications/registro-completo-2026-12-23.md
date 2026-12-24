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

## Publicación y comprobación AWS — completadas
Despliegue `jicvmp0en0` **SUCCEEDED** en Amplify `clamor-conecta`, `preview`, Ohio us-east-2. Fuente funcional dffd9ab; checkout publicado45333339473cd986bd21de0b8774139b07f8195a (delta posterior exclusivamente documental). Vista previa: https://preview-huw3--clamor-conecta.amplify.app. PR1 actualizada, rama migracion-amplify, sin merge a main ni producción.

Recorrido remoto completado con inicio de sesión nativo y usuarios admin/consulta ficticios, dos sucursales propias y un expediente de prueba único. Se comprobaron:
- Sucursal, campos, motivo y foto inválidos rechazados sin crear persona parcial; ruta antigua mínima también rechazada.
- Ficha completa, excepciones, tabla familiar, cinco firmas ficticias y foto preparada persistidas/recargadas. Foto almacenada<=400KiB. Listado por sucursal incluye la ficha sin visita; Personas presentes no la incluye.
- Consulta limitada por sucursal; confidenciales solo tras permiso explícito y ausentes tras revocarlo; consulta no puede escribir.
- Edición conserva la foto y los antecedentes; duplicado409 y ficha incompleta400 conservan el estado.
- Corrección compartida sin confirmar409, confirmación con estado observado200, motivos anteriores conservados y otros campos/confidenciales intactos. El caso de dos ediciones desactualizadas se probó localmente, no se atribuye al recorrido AWS.
- Persona sigue listada tras salida; auditoría no copia el contenido privado ficticio.

ResultadoPASS y limpiezaPASS: se eliminaron únicamente cuentas, sucursales y expediente ficticios creados por el recorrido. Auditoría inmutable conservada. Cuenta y expediente del propietario no modificados. Registro sanitizado: [resultado remoto](registro-completo-aws-2026-12-23.md). El script privado está excluido de Git y del despliegue; no se publicó ningún secreto.

Después de publicar: AWS FREE/ACTIVE; accesoHTTP y WAF nulos; log de base habilitado sin cambio. Cuatro migraciones aplicadas, cero pendientes, backendREADY. Esta corrección no agrega migraciones.

Límites: navegador real del propietario no disponible; interfaz comprobada en Chrome aislado local y backend publicado mediante HTTP autenticado. No se restauró la base real ni se certifica autenticidad de firmas. Permanecen L61/L62/L64 no bloqueantes; detalles en revisión. El expediente previo incompleto permanece legible en Personas/Todas las sucursales; al editarlo se exige elegir sucursal y completar o justificar la ficha.
