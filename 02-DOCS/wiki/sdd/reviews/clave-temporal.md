# Revisión de contraseña temporal

## Ronda 1
Fuente54d599f19805e5491aa03b9d3f0d480ba7eec4df, incremento desde22dca86. Panel independiente de corrección, seguridad y pruebas. Cuatro entradas por lente: contrato humano, spec, fuente/diff congelados y comando de comprobación. Un verificador independiente por hallazgo consolidado.

5 observaciones →4 únicas →3 confirmadas should-fix y1 UNPROVEN. Ningún blocker confirmado. Veredicto: APPROVE WITH NITS; se corrigen las dos carencias de pruebas antes de publicar.

| Hallazgo / registro | Evidencia independiente | Resultado |
| --- | --- | --- |
| F1 / L41, AC4: sesión de login pendiente creada después de revocar sesiones | La aplicación consulta la marca después del proveedor. El paquete local permite esa secuencia, pero no acredita versión, orden ni garantías del servicio administrado de AWS. Prueba focalizada9/9; no reproducción real de esa concurrencia. | UNPROVEN; pregunta técnica registrada. No es defecto confirmado ni se presenta como garantía de todas las intercalaciones del proveedor. |
| F2 / L42, AC3: longitud Unicode | Prueba en memoria: seis símbolos astrales suman12 unidades UTF-16 y pasan;65 suman130 y se rechazan. La validación actual cuenta unidades, no puntos de código. | CONFIRMED should-fix. Seguimiento aceptado, no se altera silenciosamente AC3. |
| F3 / L43, AC6: página y navegación no cubiertas | La página actual llega a ready y Dashboard redirige correctamente; mutantes siemprepreparing y sin redirección sobreviven las pruebas permanentes. | CONFIRMED should-fix de cobertura. Corrección de pruebas en curso. |
| F4 / L44, AC3: extremos12/128 sin éxito probado | Código acepta ambos; mutante de comparadores exclusivos los rechaza y la prueba UI sigue pasando. Casos de integración trazados usan valores interiores. El rerun del verificador se detuvo por EPERM de loopback; no se atribuye una suite completa a ese verificador. | CONFIRMED should-fix de cobertura. Corrección de pruebas en curso. |

## Seguimientos aceptados
- L41: verificar con evidencia específica del servicio administrado el orden entre verificación de credenciales, creación de sesión y revocación concurrentes. La revocación secuencial sí se comprobó con cuenta ficticia real. La ausencia de reproducción concurrente no prueba que el escenario sea imposible.
- L42: definir y probar una política Unicode coherente con el proveedor y todos los formularios. AWS documenta maxPasswordLength entre8 y128; elevarlo a256 no es una solución admitida. La implementación entregada conserva el límite existente de128 unidades UTF-16; AC3 no queda demostrado para todos los caracteres Unicode. La clave inicial emitida usa ASCII y no alcanza esos límites. Esta limitación estrecha no impide el flujo solicitado y queda visible para seguimiento.

Fuente de restricción del proveedor, consultada2026-12-23: https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-password.html#backend-auth-password-settings

Presupuesto de mejora:250 líneas de pruebas y helper si hace falta, sin alterar código de producción, configuración ni migración. La segunda revisión se limita al incremento desde54d599f. La obligación real del propietario se activará solo después de desplegar y comprobar el flujo completo en preview con cuenta ficticia.

## Corrección de pruebas de ronda 1
Dos archivos de pruebas,117 líneas añadidas, dentro del presupuesto. Cuatro mutantes en copias aisladas fallan por la aserción esperada: estado permanentemente preparing, ausencia de redirección del Dashboard, exclusión del extremo12 y exclusión del extremo128. Los extremos se prueban en envío real del formulario y POST con PostgreSQL real.

Fuente restaurada:152/152 con `node --import tsx --test --test-concurrency=1 tests/*.test.mjs`; tipos, build:amplify y diff--check aprobados. Dos ejecuciones paralelas tuvieron desconexiones durante limpieza PostgreSQL; la segunda señaló la prueba existente de login con sus13 subpruebas verdes. Se registra la limitación del entorno y no se atribuye éxito a esas ejecuciones. La ejecución serial de toda la suite terminó sin fallos. La aplicación y sus contratos no cambiaron en esta corrección.

## Ronda 2
Fuente d2a265226736164a5f82493161699b3f21f476e2, solo divergencia desde54d599f. Tres lentes independientes,22/22 focalizadas por lente.3 observaciones →2 únicas: F1/L45 should-fix de cobertura HTML y F2/L46 nit documental. Verificador independiente CONFIRMED L45 mediante traza completa y dos mutantes que mantuvieron11/11 UI. El formulario actual tiene atributos correctos; no hay blocker.

L46 corregido: la orden serial sitúa `--test-concurrency=1` antes de las rutas. Se comprobó el registro de la ejecución correcta152/152. El comando anterior pasaba una opción después del glob; no era prueba de ejecución serial.

L45 describe una limitación diferente de la ya corregida: llamar onSubmit comprueba el manejador, pero no ejecuta minLength/maxLength nativos del navegador. Dos mutantes de atributos de confirmación mantienen22/22 mientras Chromium impide enviar12 o recorta128. El revisor de pruebas comprobó que la fuente actual conserva y envía ambos extremos en Chromium. El código actual funciona; falta conservar esa verificación como regresión permanente.

## Aclaración de evidencia de AC6
La advertencia del ledger sobre AC6 recurrente distingue tres capas: el efecto de entrada y redirección, el envío del manejador y las restricciones HTML previas al envío. Las dos primeras tienen regresiones permanentes; la tercera se comprobó independientemente con Chromium original/mutantes. No se elimina ni rebaja el criterio. La automatización permanente de esa tercera capa queda como seguimiento aceptado L45. No equivale a un defecto funcional de la fuente actual.

## Revisión de cierre
Incremento completo22dca86..d2a2652. AC1: login y página real redirigen/conservan obligación, incluido pre-setup. AC2: rutas de datos/setup y ACL de tabla privada probadas. AC3: confirmación, contraseña actual y extremos ASCII probados; permanece limitación Unicode L42. AC4: cambio y sesiones anteriores probados, concurrencia de cambios y rollback locales; orden interno de login concurrente sigue pregunta UNPROVEN L41. AC5: origen/cuerpo/cuotas/cookies y preparing probados. AC6:152/152, tipos/build, dos paneles y controles independientes del formulario; regresión nativa permanente L45 pendiente. AC7: emisión real retenida hasta despliegue y smoke ficticio satisfactorios.

Total8 observaciones →6 únicas:4 should-fix confirmados,1 pregunta UNPROVEN y1 nit. Corregidos L43/L44/L46; seguimientos aceptados L41/L42/L45. Cero blockers confirmados. La documentación de cierre no cambia producción.

**Veredicto final: APPROVE WITH NITS.** Publicar únicamente preview autorizado, probar recorrido completo con fixture eliminable y solo después emitir la clave propietaria. No fusionar main ni publicar producción.

## Validación cloud posterior al panel
Despliegue vrumitt13b completo, pero smoke encontró POST válido503. Diagnóstico con proveedor real demostró cookie viva válida junto con varios borrados Max-Age0/valor vacío. La prueba previa de contrato comprobaba la cookie viva, pero no la lista completa; el mock local omitía los borrados. El selector de producción exigía una sola entrada nativa total y rechazaba esa respuesta legítima. La emisión propietaria se detiene: el veredicto previo no sustituye la comprobación final en AWS.

Corrección acotada de selección y regresión, presupuesto70 líneas, ronda3 solo delta desde884d9b7. Se mantienen verificaciones de cookie viva única/positiva/identidad y errores cerrados. Dos fixtures fallidos y el fixture diagnóstico se eliminaron; sin cambio al propietario.

Evidencia de corrección: filtro anterior rechaza la respuesta legítima con503; filtros mutantes que ignoran cualquier valor vacío o cualquier Max-Age0 fallan en sus casos negativos. El mock garantiza una nueva sesión verificable incluso en esas respuestas malformadas, evitando que una sesión inexistente oculte un selector permisivo. Fuente correcta24/24 focalizadas,154/154 seriales, tipos/build/diff-check aprobados. Delta42 líneas en2 archivos, dentro del presupuesto70.

## Ronda 3 y cierre posterior al fallo cloud
Fuente336796ce96d2da70a694fd0ac9d7004f62757e9b, delta desde884d9b7. Corrección y seguridad:0 hallazgos. Pruebas:1 should-fix L47, déficit de cobertura de múltiples cookies vivas con primera verificable. La fuente actual rechaza dos cookies vivas del mismo nombre o de nombres distintos; comprobación independiente del revisor. Verificador CONFIRMED por traza la falta del caso mixto y13/13 focalizadas; no atribuye a su ejecución las24 ni el mutante genérico de selección de primera cookie.

L47 se acepta como seguimiento: el déficit existía en el padre y el filtro cambió en este incremento; no es un fallo funcional nuevo. Incorporar fixtures con dos sesiones válidas, sin que una sesión inexistente oculte un selector incorrecto. La advertencia recurrente de AC6 se aclara conservando el criterio: evidencia local de contrato más reproducción cloud fallida y regresión específica; la comprobación final real sigue obligatoria. No se equipara suite verde con todas las variantes de respuesta posibles.

Tres rondas cerradas. Total9 observaciones →7 únicas:5 should-fix confirmados,1 pregunta UNPROVEN y1 nit. L43/L44/L46 corregidos; L41/L42/L45/L47 aceptados como seguimientos explícitos. Fallo de interoperabilidad cloud corregido separadamente y cubierto por regresión. **Veredicto final del código336796c: APPROVE WITH NITS, cero blockers.** Publicar corrección preview y ejecutar smoke real antes de emitir la clave propietaria. Sin nuevas modificaciones de producción para prolongar el panel.
