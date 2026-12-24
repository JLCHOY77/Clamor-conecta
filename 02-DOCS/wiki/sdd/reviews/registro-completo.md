# Revisión de registro completo

## Ronda 1 — 91ae5c13
Base `08845627842aa34f5297133b569ee7c475da5b5d`; fuente `91ae5c13ef7a83aa5270bddd7a255e7e01685bce`. Tres lentes independientes con contexto fresco y cuatro entradas: petición humana íntegra, spec aprobada, fuente exacta y comando serial con Chrome/PostgreSQL. No recibieron razonamiento ni veredicto del autor.

El clasificador por rutas devolvió riesgo1; el plan aplica riesgo2 por persistencia y permisos y se ejecutó el panel completo. Cada lente pasó162/162 pruebas sin omitidas. Se inspeccionaron navegación, datos del PDF, obligatoriedad, permisos, límites de cuerpos e imágenes, auditoría, transacciones y compatibilidad histórica. La lente de pruebas probó variantes funcionales en copias aisladas.

Resultado:8 reportados →7 únicos →7 confirmados independientemente, todos `should-fix`,0 bloqueos. Los dos reportes de firma se agruparon por el mismo callback y causa, conservando ambos escenarios. Veredicto R1: **APPROVE WITH NITS**. Se decidió corregir los siete antes de publicar; estimación400 líneas adicionales con regresiones, sin cambio de modelo amplio.

| ID | Criterio / lentes | Hallazgo y evidencia independiente | Disposición |
| --- | --- | --- | --- |
| L48 / F1 | AC3 / seguridad y pruebas | Callback de carga PNG conserva `general` anterior tras await y carece de cancelación al desmontar. Traza estática independiente confirma reemplazo de ediciones recientes y setter persistente del nuevo Dashboard. El patrón existía en el editor anterior; el delta lo incorpora al alta/edición integrada. Verificación dinámica independiente no completada; no se usa como evidencia. | Corregir actualización y ciclo de vida. |
| L49 / F2 | AC1 / corrección | Chrome/PostgreSQL:20 Alvarez con cédulas8-55-1200…1219, nuevo Zapata8-55-12. Éxito200, total21, primera página no contiene nuevo; página2 sí. Con Álvarez acentuado la ordenación local difiere, por lo que la prueba confirmada utiliza Alvarez. | Mostrar id exacto guardado. |
| L50 / F3 | AC4 / seguridad | Prueba unitaria pura: PNG transparente600x200 con0 píxeles visibles cumple firma sin excepción. El validador anterior aceptaba el formato, la nueva regla de completitud lo cuenta como respuesta. | Rechazar firma vacía al guardar; preservar lectura/restauración histórica. |
| L51 / F4 | AC4 / corrección | PostgreSQL: A válida con ocupaciónDocente; guardarB con excepción y ocupación vacía modifica el dato global; A sin excepción pasa de200 a400. | Proteger consistencia de datos compartidos sin inventar motivos ni reescribir fichas ajenas. |
| L52 / F5 | AC4 / pruebas | Original rechaza referenciaOtros sin detalle; variante que omite solo `referral_other` la acepta y las5 pruebas unitarias pasan. | Añadir caso condicional positivo/negativo. |
| L53 / F6 | AC2 / pruebas | Traza independiente: pruebas actuales solo ficha y visita cerrada; eliminar exclusión de visita anulada no altera sus aserciones. Casos anulados existentes comprueban otros reportes, no filtroPersonas. | Añadir única visita anulada sin ficha. |
| L54 / F7 | AC1 / pruebas | Traza independiente: prueba navegador verifica filtro/fila pero nunca valor numérico de tarjeta; variante que filtra solo el contador por sucursal sobrevive. | Comparar total con listado accesible. |

Fuentes de consolidación locales: `/private/tmp/clamor-reg-r1-{correctness,security,tests}.md` y `/private/tmp/clamor-reg-r1-consolidated.json`. Ledger local: ronda1/3 de `registro-completo/T1`, panel vinculado a91ae5c1, L48–L54. Sin reabrir tareas de acceso o contraseña anteriores.

## Revisión del delta y cierre
Corrección de siete hallazgos:7 archivos funcionales,+180/−32 líneas, dentro de estimación400. Firmas usan actualización sobre estado actual y versión/propietario del canvas para descartar resultados antiguos; documento se identifica por sucursal. Guardado consulta el id retornado y abre ese expediente; si falla la lectura posterior, informa que el guardado sí terminó. Completitud de firmas comprueba variación del contenido visible solo en escritura, conservando validación histórica para restore. Borrado de ocupación/nacimiento se rechaza409 si otra ficha depende del valor. Las tres brechas de cobertura tienen regresiones explícitas.

RED observado en `/private/tmp/clamor-reg-r2-red-corrected-fixture.log`. GREEN final165/165,0 omitidas, Chrome/PostgreSQL reales locales en `/private/tmp/clamor-reg-r2-green.log`; tipos/build y diff check aprobados. Pendiente panelR2 únicamente del delta, no repetir la revisión inicial ni reabrir tareas anteriores.

## Ronda 2 — 946aa89
Fuente `946aa89c13ef9ef76580ef2f801710c9036052b5`, delta desde91ae5c1. Tres lentes frescas; corrección/pruebas165/165 locales. Seguridad fue estática: la suite no se completó en esa lente y no se presenta como aprobada.7 reportados →5 grupos únicos →5 confirmados independientemente, todos should-fix,0 bloqueos. Las dos observaciones del mismo guard compartido se conservaron dentro de un grupo con sus criterios/lentes. Veredicto **APPROVE WITH NITS**; se decide corregir los cinco dentro de la tercera y última ronda ordinaria.

| ID | Criterios / lentes | Confirmación independiente | Disposición |
| --- | --- | --- | --- |
| L55 / F1 | AC5 / corrección | Traza: guardar durante PNG de sustitución activa busy, desmonta canvas y cancela carga; si POST falla queda solo firma previa. | Bloquear envío durante preparación y conservar borrador. |
| L56 / F2 | AC5,AC7 / corrección,pruebas | Traza: COMMIT y POST200 preceden GET; UI espera GET sin plazo antes de confirmar/cerrar. | Confirmar POST inmediatamente; detalle aparte cancelable/acotado. |
| L57 / F3 | AC4 / corrección | Prueba pura: crema uniforme sola rechazada, crema con relleno transparente aceptada por contraste del margen. Ya aceptada antes; corrección incompleta, no nueva regresión. No certificación legal. | Evaluar contenido sin contar relleno como trazo. |
| L58 / F4 | AC4,AC2 / corrección,seguridad | Traza: dos fichas dependientes impiden corregir globalmente a desconocido; respuesta condicional revela al operador existencia de dependencia fuera de su sucursal, sin sede ni contenido. | Corrección compartida explícita solo admin, autorización independiente de fichas ajenas y confirmación desmarcada. |
| L59 / F5 | AC4 / pruebas | Traza de todas las aserciones: falta lado positivo de otra ficha ya exceptuada; código actual sí lo permite. | Regresión positiva conservando motivo previo dentro de la nueva política de confirmación. |

La alerta recurrente AC4 se pasó por clarify en modo automático. Decisiones y límites observables están en la spec y cola review-after; no se elimina ningún requisito. La corrección global deja de ser silenciosa: el administrador confirma el alcance y aporta el motivo; no se inventa información ni se amplía lectura de fichas. EstimaciónR3<=300líneas con regresiones, sin migración. Fuentes de consolidación en `/private/tmp/clamor-reg-r2-*.md` y JSON correspondiente. LedgerL55–L59, ronda2/3.

CorreccionesR3 verificadas: preparación de firma bloquea envío y se cancela al desmontar; POST200 confirma/cierra antes de GET de detalle, acotado a5segundos y cancelado por nueva navegación/acción; contenido de firma descarta uniformidad con relleno y blanco invisible al componer sobre blanco; corrección compartida exige admin, confirmación booleana y motivos válidos, preserva motivos previos y privados y conserva atomicidad. Se probó rollback y se añadieron casos positivos/negativos.

RED `/private/tmp/clamor-reg-r3-red.log` y `/private/tmp/clamor-reg-r3-alpha-red.log`; GREEN final167/167 sin omitidas en `/private/tmp/clamor-reg-r3-alpha-serial.log`; tipos/build y diff check aprobados. El deltaR3 superó la estimación300 por regresiones y el caso blanco con alfa, sin ampliar funcionalidad. El diff funcional neto acumulado de toda la tarea sigue dentro del presupuesto original:17 archivos,1288 añadidas y208 eliminadas (1496líneas frente a1600). Sin migraciones ni dependencias nuevas. Pendiente tercer panel únicamente del delta desde946aa89.

## Ronda 3 — a165fa3 — CHANGES REQUESTED
Fuente final `a165fa3c774d530af5b22755195f6d94eeee3fcb`, delta desde946aa89. El commit local ba2a553 se enmendó antes de cerrar el panel para incluir ocho líneas de regresión ya ejecutada que faltaban en staging; runtime idéntico. Los tres revisores recibieron fuente corregida, conservaron registro ciego y contrastaron la diferencia. Corrección/pruebas167/167; seguridad estática sin hallazgos.

Cinco hallazgos únicos: L60 bloqueante y L61–L64should-fix. L60 CONFIRMED por verificador independiente mediante traza: el formulario muestra retirada de ocupación con el estado que abrió; otra edición agrega nacimiento; el servidor recalcula campos retirados bajo bloqueo pero solo comprueba un booleano. Puede borrar el nacimiento nuevo y propagar un motivo obsoleto sin haber confirmado ese campo. El padre946aa89 rechazaba este caso. Evidencia suficiente de causalidad, gravedad y alcance; no se usa como prueba una suite verde que omite esta intercalación.

L60 se aparcó en el ledger y en cola blocking. No push ni despliegue de la corrección. Se preparó propuesta acotada de recuperación y se solicitó autorización explícita del propietario, conforme a review/references/exceptional-recovery.md. No se inició código de recuperación. Mantener tarea y findingID originales; no crear cuarta ronda ni reiniciar contadores.

Los cinco hallazgos quedaron confirmados independientemente. L61: el plazo5s funciona pero la prueba cancela antes por otra acción, por lo que no comprueba vencimiento. L62: traza y ejecución en memoria de funciones confirman que paginar no cancela detalle pendiente, que puede abrirse sobre página2; interrupción visual recuperable. L63: traza confirma que el test de navegador restaura los datos antes del POST y solo el test de API envía confirmacióntrue; falta comprobar la casilla en una corrección real. L64: prueba unitaria pura acepta papel uniforme con borde parcialmente transparente, también en946aa89; defecto persistente, no nuevo bloqueo. El verificador no reprodujo la rasterización exacta de Chromium y no se presenta como verificada por él. Son seguimientos no bloqueantes separados de L60; quedan aparcados con la tarea, sin ampliar por ellos la recuperación propuesta.

## Recuperación excepcional autorizada — dffd9ab — APPROVE WITH NITS
El propietario autorizó expresamente la corrección acotada y una validación independiente adicional. Se registró `recover` sobre el mismo `registro-completo/T1` y L60, sin cuarta ronda ordinaria. Candidata `dffd9ab15a24ac97374deff9a68e50b4e03956eb`, delta desde a165fa3. Corrección funcional:3archivos,+75/−8 líneas frente a estimación150. Sin migración ni dependencias.

La confirmación incluye campos y valores básicos observados. Se compara bajo bloqueo antes de escribir; estado o alcance obsoleto409, formato inválido400. El navegador envía la confirmación real y la corrección vigente devuelve200. RED independiente del arreglo en `/private/tmp/clamor-reg-l60-red.log`; suite final168/168, tipos/build y diffcheck aprobados.

Tres revisores nuevos recibieron contrato humano, spec/alcance aprobado, SHA/delta y comando. Cada lente ejecutó168/168 con Chrome y PostgreSQL temporal,0 omitidas.0 reportados →0 únicos →0 por verificar. Informes persistentes en [corrección](registro-completo-recuperacion/correctness.md), [seguridad](registro-completo-recuperacion/security.md) y [pruebas](registro-completo-recuperacion/tests.md). Se observaron rechazo sin cambios, corrección vigente, casilla real, permisos y rollback. Cambio aislado de edad y retiro que deja de existir se verificaron por traza, no por una ejecución específica.

`recovery-result passed` quedó ligado a dffd9ab y cerró L60. L63 también fixed: envío real de la casilla y snapshot exacto observado por Chrome y revisores. Q5 se cierra bajo la autorización previa de corregir, verificar y publicar. Permanecen no bloqueantes L61 (cobertura del plazo5s), L62 (detalle tardío al paginar) y L64 (papel uniforme con borde parcial aceptable como firma). Se conservan explícitos para seguimiento; no se ampliaron las correcciones autorizadas.

Cierre de esta entrega: **APPROVE WITH NITS**,0 bloqueos abiertos. Fuente de despliegue funcional dffd9ab; la documentación posterior no cambia runtime. Pendiente comprobación real en preview; no atribuir al panel evidencia de AWS ni autenticidad legal de las firmas.

Publicación posterior verificada: jicvmp0en0SUCCEEDED y recorridoAWS con fixturesPASS, limpiezaPASS. No se modificó la fuente funcional después de dffd9ab. Evidencia independiente del panel en `../verifications/registro-completo-2026-12-23.md`.
