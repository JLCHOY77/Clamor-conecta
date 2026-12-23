# Revisión del acceso por usuario

## Ronda 1
Fuente63cd5eefab1cc0fd51de905bff30859445963820, incremento desdef608bc9. Panel independiente de corrección, seguridad y pruebas. Cada lente recibió contrato humano, especificación aprobada, diff exacto y comando de comprobación. Las verificaciones de hallazgos se hicieron con contexto independiente.

10 observaciones →7 defectos únicos →7 confirmados. Todos should-fix,0 blockers. Veredicto de esta ronda: APPROVE WITH NITS; se decide corregir los7 antes de publicar. Ninguno refutado ni descartado. La corrección será revisada como incremento, sin repetir la revisión completa.

| Hallazgo / registro | Criterio | Verificación independiente | Resultado |
| --- | --- | --- | --- |
| F1 / L32: administración omite alias guardado | AC3 | API respondió200 con alias almacenado pero sin campo username; el editor quedaba vacío. Traza hasta SELECT de queries.ts. | Confirmado; corregido y con regresión local verde |
| F4 / L33: restore pierde alias de cuenta existente | AC5 | Traza de validación, coincidencia por correo y continue anterior a escritura de username. La reproducción local quedó bloqueada por permiso de loopback; veredicto basado en traza. | Confirmado; corregido y con regresión local verde |
| F5 / L34: cuota compartida revela relación alias/correo | AC4 | Cuota de correo agotada provoca429 para su alias antes de verificar contraseña; otro alias devuelve401. Verificación por traza de transacción y ruta pública. | Confirmado; corregido y con regresión local verde |
| F6 / L35: logout simula éxito ante401 del proveedor | AC4 | Petición HTTP con proveedor401 invalid_credential devolvió200 y borró cookies; control503 devolvió503 sin borrarlas. | Confirmado; corregido y con regresión local verde |
| F7 / L36: prueba no envía formulario real | AC1 | Cambiar lectura de identifier a email produjo identifier="null", mientras las2 pruebas UI seguían pasando. | Confirmado; corregido y con regresión local verde |
| F8 / L37: prueba no exige contraseña intacta | AC4 | Sustituir contraseña saliente por constante mantuvo121/121 verdes; proveedor independiente que verifica contraseña rechazó el mutante. | Confirmado; corregido y con regresión local verde |
| F9 / L38: prueba logout ignora ruta y revocación | AC4 | Ruta inexistente pasó prueba aislada1/1; proveedor que exige ruta correcta dio503 y mantuvo sesión, frente200 y revocación del original. Suite completa del verificador bloqueada por loopback. | Confirmado; corregido y con regresión local verde |

La suite inicial pasó121/121, tipos y compilación. Esas cifras no sustituyen las pruebas de regresión de los hallazgos anteriores. Una primera ejecución de revisión tuvo cierres de conexión PostgreSQL; su repetición pasó. No se usaron cuentas reales ni AWS durante estas revisiones.

## Ajuste de diseño verificado
Se separa la cuota por identificador presentado normalizado:10/15min por usuario o correo, con200 globales/min. Evita usar el correo privado resuelto como llave observable; los dos identificadores conservan20 intentos combinados. Se mantienen las garantías de AC4 y se sustituye la prueba que imponía el detalle incorrecto de cuota compartida.

La cuota global cuenta también solicitudes de un identificador ya limitado. Un429 del proveedor se presenta como fallo genérico de credenciales; únicamente las cuotas de aplicación generan429 público, evitando que la limitación interna del proveedor vuelva a revelar una relación privada. Fallos de disponibilidad conservan503.

Presupuesto estimado de corrección:250 líneas funcionales y de pruebas, más documentación. El sello no está habilitado; se conserva SHA, diff y ledger local. Fuentes temporales de revisión: /private/tmp/clamor-username-r1-*.md y /private/tmp/clamor-username-r1-grouped.json. Esta página conserva la evidencia durable, sin depender de esos archivos temporales.

## Corrección de ronda 1
Siete archivos funcionales/de pruebas,133 líneas añadidas y40 eliminadas:173 dentro del presupuesto250. Suite125/125, typecheck, build:amplify y diff--check aprobados. F7/F8/F9 rechazaron respectivamente campo antiguo, contraseña constante y ruta de cierre inexistente; al restaurar código los tres pasaron. La revisión independiente del incremento queda pendiente.

## Ronda 2
Fuente fee2f7c, solo incremento desde63cd5ee. Tres observaciones →1 hallazgo único should-fix (F1/L39),0 blockers. Las tres lentes reprodujeron el rechazo400 de un respaldo válido después de intercambiar o reasignar alias entre cuentas también restauradas. Verificador independiente CONFIRMED por traza completa de exportación, cambios permitidos, validación y transacción contra ambos SHA. Los controles locales dirigidos de acceso y cierre pasaron. Veredicto consolidado APPROVE WITH NITS; se decide corregir el caso antes de publicar.

El ledger advierte evidencia recurrente de AC5 en dos rondas. Se aplica clarify: requisito inalterado; faltaba demostrar conservación del estado final de varias cuentas. La spec ahora hace explícita esa demostración, sin rebajar el criterio. La prueba que fuerza vencimiento no acredita por sí sola la duración exacta de ventanas; el código y un control independiente de16min sí la comprobaron. Esa limitación anterior de cobertura no es un hallazgo nuevo del incremento.

Presupuesto de la segunda corrección:70 líneas en restauración y pruebas. Liberar temporalmente, dentro de la misma transacción bloqueada, solo alias de cuentas existentes distintas del administrador actual cuyo campo se restaura; preservar administrador, cuentas ajenas y campos ausentes históricos. Luego verificar unicidad final y aplicar. Ronda3 limitada a este incremento.

Corrección completada:50 líneas añadidas y6 eliminadas en2 archivos, dentro del presupuesto. Los casos de intercambio y cadena fallaron antes del arreglo; después8/8 comprobaciones focalizadas y130/130 de suite. La primera suite tuvo una desconexión PostgreSQL durante limpieza de una prueba existente; repetición exacta pasó, sin cambios de fuente. Tipos, compilación Amplify y diff--check correctos. Ronda3 pendiente.

## Ronda 3 y cierre
Fuente funcional94685398ebc46e5ffca1a9b78eab990971a020cc, incremento desdefee2f7c. Corrección y seguridad: APPROVE,0 hallazgos. Pruebas:1 observación should-fix de cobertura (F1/L40),0 defectos del código congelado. Verificador independiente confirmó por traza la cobertura incompleta de dos combinaciones: liberar un alias cuyo titular tiene null explícito en el respaldo y liberar por correo cuando el ID local difiere del respaldado. El código actual supera ambos recorridos en las pruebas independientes del revisor; dos mutantes incorrectos sobreviven la suite permanente.

Resultado L40: aceptado como seguimiento no bloqueante para incorporar esas dos regresiones permanentes; no se modifica fuente para prolongar el ciclo. Requisito AC5 conservado y comprobado en los recorridos independientes. Todos los defectos funcionales L32–L39 están corregidos. Totales:14 observaciones →9 únicas →9 confirmadas;8 corregidas y1 mejora de cobertura registrada. Ningún hallazgo refutado ni blocker abierto.

Revisión de cierre del incremento completo f608bc9..9468539: AC1 usuario/correo y misma contraseña probados con formulario y proveedor simulado; AC2 formato/unicidad concurrente PostgreSQL; AC3 reserva, setup, administración y permisos; AC4 origen/cuerpo, cuotas independientes, cookies y revocación; AC5 compatibilidad histórica, estado final y rollback; AC6 suite130/130, tipos/build y tres lentes. La prueba real de proveedor en preview sigue como comprobación posterior al despliegue, documentada separadamente. Sin cambio de proveedor/plan/producción/contraseña del propietario.

**Veredicto final: APPROVE WITH NITS.** Publicar la vista previa autorizada y comprobar allí usuario/correo, sesión y eliminación de cuentas ficticias. El cierre solo añade documentación; no cambia los bytes funcionales revisados.
