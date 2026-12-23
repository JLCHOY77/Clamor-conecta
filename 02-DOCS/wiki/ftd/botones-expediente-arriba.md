---
author: Jose Luis Garcia Choy
branch: migracion-amplify
status: in-progress
---
# Botones de exportación junto al movimiento

## Intent
El usuario pide subir los botones de la ficha al lado de Registrar salida y hacer lo mismo con Excel/PDF en la primera pantalla del expediente. Capturas humanas muestran ambos grupos en secciones inferiores.

## Scope
AC1 Historial: Excel y PDF se muestran en el encabezado de la persona, junto a Registrar salida/ingreso; desaparecen de la cabecera del historial inferior.
AC2 Ficha: Descargar ficha PDF e Imprimir ficha aparecen en esa misma zona superior y desaparecen de junto a Actualizar ficha. Mantienen estado/carga y selección de sucursal del formulario existente.
AC3 En móvil se acomodan sin desbordar ni tapar las acciones; siguen funcionando exportación, impresión, cambio de vista, carga y permisos existentes. No cambia servidor, datos, contenido del PDF, roles, visitas ni nombres de botones.
AC4 Verificación de navegador, tipos/build, revisión según riesgo y despliegue en la misma previewOhio/PR1 autorizadas; no main ni cambios de plan.

## Checklist
- [x] Reubicar controles de historial y ficha, manteniendo sus manejadores.
- [x] Reutilizar pruebas existentes de descarga, impresión, cambio de sucursal y permisos.
- [x] Inspeccionar capturas de escritorio y móvil; tipos/build correctos.
- [ ] Revisión independiente según riesgo y publicar preview.

## Evidence
Base5405201ccfe45bc48b4638796d1c85b1532cf959. Rama/publicación autorizadas en esta sesión. Los controles de ficha conservan su estado dentro de IntakeForm y se presentan en un espacio del encabezado; no se duplican sus reglas ni solicitudes.

## Next
Revisión independiente del delta y publicación en la preview autorizada.

56/56 pruebas existentes,0omitidas, con PostgreSQL temporal y Chrome real aislado. Se reutilizó la suite con instrumentación temporal de capturas, retirada al terminar; no nuevas pruebas permanentes por ser un cambio de ubicación. Comando `/private/tmp/clamor-toolbar-checks.py`, log `/private/tmp/clamor-toolbar-checks.log`. Typecheck, build:amplify y diff-check correctos.

Inspección visual de cuatro capturas ficticias `/private/tmp/clamor-toolbar-{history,intake}-{desktop,mobile}.png`: ambas vistas con exportaciones arriba y sin duplicados inferiores. Escritorio1280×800: exportaciones y Registrar ingreso comparten y=240,34; anchura/scrollWidth del encabezado1048/1048. Móvil390×844:370/370; ficha permite salto de fila del movimiento y conserva todos los botones dentro. La misma posición de JSX contiene Registrar salida para personas dentro; no se modificó presencia de registros reales. DescargaA/B, cancelación de una descarga anterior, impresión y permisos existentes pasaron.

Riesgo calculado1 sobre los tres archivos de interfaz; corresponde una revisión fresca. Sin cambios de servidor, dependencias, contenido PDF ni consultas.

## Revisión y corrección acotada
Ronda1, d610d46: una lente fresca,56/56, tipos/diff. Un should-fix AC3: al subir solo los botones, un error de descarga quedaba fuera del área visible a320×568. Verificación independiente estática CONFIRMED; permisos seguían rechazando la petición. RegistroL78. Se trasladan también progreso, error y explicación de falta de permiso, conservando los mismos estados; sin cambiar manejadores ni servidor.

Después del ajuste,56/56,0omitidas, tipos y buildAmplify correctos. Captura `/private/tmp/clamor-toolbar-mobile-error.png` inspeccionada: error y375,64–446,42 dentro del diálogo y9–559 a320×568; aserción temporal verifica la geometría. Las cuatro capturas de ambas vistas siguen dentro del ancho. Log `/private/tmp/clamor-toolbar-checks-r2.log`. L78fixed; revisión siguiente solo del delta de mensajes.

<details><summary>Informe independiente ronda1</summary>

# Revisión de ubicación de los botones del expediente

**Veredicto:** CHANGES REQUESTED

Fuente revisada `d610d46ff9f54c418b16fc0d45cf1f1a46577be7`. Base `5405201ccfe45bc48b4638796d1c85b1532cf959`.

## Lista examinada

- AC1. Los botones Excel y PDF están dentro del encabezado con Registrar salida cuando se muestra el historial. La comprobación con la persona ficticia confirmó las dos solicitudes con el identificador de esa persona, el reporte de historial y el formato correspondiente. Los botones de ficha desaparecen al volver al historial.
- AC2. El contenedor del encabezado pertenece al mismo diálogo y el formulario conserva sus manejadores y el estado de habilitación. Verifiqué el único consumidor de `IntakeForm`, su importación, el ciclo de montaje del contenedor, el cambio de persona y el control de carga, sucursal y permiso. La suite existente cubre ficha sin datos, carga diferida, descarga con dos sucursales, cancelación ante cambio de sucursal, ventana de impresión y revocación de permiso.
- AC3. En Chrome local, con ficha ficticia, medí el encabezado a 320, 390, 600, 760, 761, 1020, 1021 y 1280 px de ancho. Los botones caben en el ancho del encabezado en los ocho casos. A 1280 px, Descargar ficha PDF, Imprimir ficha y Registrar salida comparten y=240. A 390 px, las dos exportaciones comparten fila y el movimiento pasa a la siguiente. A 320 px cada acción de esa fila se acomoda en una línea.
- AC3. En Chrome a 320×568, al pulsar Descargar ficha PDF con una ficha cargada y simular un 403, el botón termina en y=368 y la alerta empieza en y=980. El diálogo termina en y=559 y queda en scrollTop=0. En la base, al pulsar el botón anterior con los mismos datos, la alerta queda visible en y=503–552. El portal importa `createPortal` y recibe `outputActions`, que solo contiene los botones. Los mensajes de la exportación siguen en las líneas 282–283. La prueba existente de revocación comprueba el rol y el texto del aviso, pero esa condición también se cumple cuando el aviso queda por debajo del área visible.
- AC4. El comando de revisión completó 56 de 56 pruebas existentes, sin omisiones, con Chrome y PostgreSQL temporal. También completó `tsc --noEmit` y `git diff --check`. El comando de revisión no incluye el build ni tareas de publicación. La publicación quedó fuera de este pase de interfaz.

No se editaron archivos del proyecto. La comprobación de geometría y visibilidad fue temporal y usó respuestas locales simuladas, sin personas reales.

```json findings
[
  {
    "severity": "should-fix",
    "file": "app/components/intake-form.tsx",
    "line": 272,
    "claim": "La ficha muestra la respuesta de error fuera de la vista tras pulsar Descargar ficha PDF desde el encabezado en móvil.",
    "failure_scenario": "Chrome 320×568, administradora ficticia con ficha cargada, diálogo al inicio, descarga de la ficha devuelve 403 → el botón termina en y=368 y la alerta comienza en y=980, por debajo del diálogo que acaba en y=559. Antes del cambio, al pulsar el botón anterior, la misma alerta quedaba visible en y=503–552.",
    "evidence": "{actionsContainer&&createPortal(outputActions,actionsContainer)}",
    "class": "Visibilidad de la respuesta a una acción",
    "lens": "correctness",
    "criterion": "AC3"
  }
]
```


</details>
