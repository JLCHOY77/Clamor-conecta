# Progreso de registro completo
Base0884562, migracion-amplify. Requisitos actualizados por usuario: todos los campos obligatorios, con excepción justificada cuando no existen. ASDD automático; skills debug/PDF para diagnóstico e implement/review para ejecución.

Actualización explícita durante el trabajo: escoger sucursal obligatoriamente al registrar una persona. Incorporada al criterio AC4 y al plan; sin excepción y sin crear visita automática.
## Decision queue
- [blocking] Q5 / L60 — Ronda3 agotada, bloqueo confirmado de confirmación desactualizada entre dos ediciones. No publicar a165fa3. Propietario autorizó expresamente «Sí, corregir y verificar antes de publicar (recomendado)» el23-12-2026. Ejecutar una única recuperación acotada y validación independiente según `../plans/registro-completo-recuperacion.md`; mantener bloqueo hasta resultado aprobado.
- [review-after] Q1 — Mantener ámbito editable por rol: generales para operador, privados solo administrador; no ampliar permisos por exigir completitud.
- [review-after] Q2 — Mantener identidad esencial y edad/nacimiento; observaciones generales extra al PDF opcionales.
- [review-after] Q3 — Corrección global a desconocido: administrador con confirmación expresa y mismo motivo aplicado solo donde falta; operador no retira dato conocido. Preservar razones previas, otros campos y confidenciales. Supuesto técnico del modo automático para resolver contradicción entre completitud y preservación; no nueva aprobación humana.
- [review-after] Q4 — Firma: validación de formato/contenido visible y revisión humana del trazo. No autenticidad/certificación legal automática. Se mantienen obligatoriedad y excepción justificada.
## Estado
Diagnóstico y cuatro páginas PDF cotejados. Confirmación de DB solo lectura:1 persona, sin visitas ni ficha, no eliminada. Especificación/plan aprobados por solicitud y aclaraciones. Implementación en curso.

RED observado en `/private/tmp/clamor-reg-red-browser.log`: API mínima acepta ficha incompleta, filtro de sucursal omite ficha sin visita y persona con salida; navegador no encuentra tarjeta operable ni selector de sucursal en registro. Se incorpora guardado integrado de persona/ficha/foto y excepciones separadas por ámbito. El contrato API documenta ambos caminos de guardado; no se amplía acceso confidencial.
## Evidencia local cerrada
Suite final162/162, sin omitidas, con Chrome y PostgreSQL (`/private/tmp/clamor-reg-serial-frozen.log`). Tipos/build final y diff check aprobados. Captura móvil estable inspeccionada por raíz. Foto ficticia mayor de3MiB preparada en navegador a803831B y guardada/recargada; fallo de reemplazo conserva foto previa. Cobertura por clave y cuatro falsificaciones detectadas por pruebas: obligatoriedad, rol privado, rollback y filtro heredado.
## Evidencia pendiente
Rondas1/2 completadas con12 grupos confirmados no bloqueantes, corregidos. Suite final167/167 con navegador/PostgreSQL, tipos/build/diffcheck verdes. Diff funcional acumulado1496 líneas en17archivos, dentro del objetivo1600/20. Pendiente tercer panel del delta, publicación y recorrido AWS con fixtures propios eliminados, conservando auditoría inmutable. Ver decisiones Q3/Q4 y evidencia de revisión para las aclaraciones en modo automático.
