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
