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
