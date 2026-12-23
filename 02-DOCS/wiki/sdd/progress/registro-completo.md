# Progreso de registro completo
Base0884562, migracion-amplify. Requisitos actualizados por usuario: todos los campos obligatorios, con excepción justificada cuando no existen. ASDD automático; skills debug/PDF para diagnóstico e implement/review para ejecución.

Actualización explícita durante el trabajo: escoger sucursal obligatoriamente al registrar una persona. Incorporada al criterio AC4 y al plan; sin excepción y sin crear visita automática.
## Decision queue
- [review-after] Q1 — Mantener ámbito editable por rol: generales para operador, privados solo administrador; no ampliar permisos por exigir completitud.
- [review-after] Q2 — Mantener identidad esencial y edad/nacimiento; observaciones generales extra al PDF opcionales.
## Estado
Diagnóstico y cuatro páginas PDF cotejados. Confirmación de DB solo lectura:1 persona, sin visitas ni ficha, no eliminada. Especificación/plan aprobados por solicitud y aclaraciones. Implementación en curso.

RED observado en `/private/tmp/clamor-reg-red-browser.log`: API mínima acepta ficha incompleta, filtro de sucursal omite ficha sin visita y persona con salida; navegador no encuentra tarjeta operable ni selector de sucursal en registro. Se incorpora guardado integrado de persona/ficha/foto y excepciones separadas por ámbito. El contrato API documenta ambos caminos de guardado; no se amplía acceso confidencial.
## Evidencia local cerrada
Suite final162/162, sin omitidas, con Chrome y PostgreSQL (`/private/tmp/clamor-reg-serial-frozen.log`). Tipos/build final y diff check aprobados. Captura móvil estable inspeccionada por raíz. Foto ficticia mayor de3MiB preparada en navegador a803831B y guardada/recargada; fallo de reemplazo conserva foto previa. Cobertura por clave y cuatro falsificaciones detectadas por pruebas: obligatoriedad, rol privado, rollback y filtro heredado.
## Evidencia pendiente
Ronda1 del panel completada en91ae5c1:8 reportados,7 únicos confirmados,0 bloqueos y7should-fix. Se corrigen antes de publicar: callback de firma, selección exacta tras guardar, imagen de firma vacía, consistencia de datos compartidos y tres déficits de cobertura. Estimación400 líneas adicionales. Luego revisión solo del delta (ronda2), publicación y recorrido AWS con fixtures propios eliminados, conservando auditoría inmutable.
