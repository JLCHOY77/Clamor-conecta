# Propuesta de recuperación acotada — L60

Estado: propuesta lista, pendiente de autorización explícita del propietario. No se ha modificado código para esta recuperación ni publicado la versión candidata. Tarea original `registro-completo/T1`, tres rondas ordinarias agotadas; fuente candidata `a165fa3c774d530af5b22755195f6d94eeee3fcb`.

## Problema comprobado
Una ventana abrió el expediente con ocupación conocida y nacimiento desconocido. Otra ventana guardó la fecha de nacimiento. La primera confirmó solo retirar la ocupación; el booleano genérico autorizó también borrar la fecha nueva y propagar un motivo anterior. Reproducción local del revisor y traza independiente CONFIRMED; L60 es bloqueante por pérdida persistente sin confirmación del alcance real.

## Corrección propuesta
Vincular la confirmación con los campos y valores básicos que el administrador vio. El servidor compara ese estado con el registro actual bajo el bloqueo existente. Si cambió un valor o el conjunto de campos que se retirarían, rechazar con409 antes de cualquier escritura y pedir recargar/reconfirmar. No ampliar permisos ni confiar únicamente en la casilla. Validar estrictamente el formato de la confirmación y conservar la operación válida sin conflicto.

## Alcance máximo
Formulario/contrato de registro, validación de la confirmación compartida y regresiones asociadas. Objetivo<=150 líneas de código/pruebas en archivos existentes, sin migración, dependencias, cambios de contraseña, datos reales, roles nuevos ni otras funciones. La prueba de envío real de la casilla se integra en esta regresión. Los demás hallazgos no bloqueantes se registran por separado; no reabrir la búsqueda general.

## Prueba de aceptación
Simular ambas ediciones con fixtures locales: guardar fecha nueva desdeB; enviar confirmación obsoleta desdeA; esperar409 y comprobar que fecha, ambas fichas y auditoría de cambios permanecen intactas. RecargarA y confirmar el alcance vigente debe permitir la corrección explícita esperada. Cubrir cambio de valor conocido y cambio de conjunto de campos, confirmación ausente/malformada, rol y rollback. Ejecutar controles apropiados y un panel independiente sobre el delta exacto como única recuperación excepcional.

## Publicación
Solo tras resultado de recuperación aprobado y sin bloqueos: actualizar GitHub y desplegar fuente en previewOhio. Comprobar AWS con fixtures propios eliminables; conservar auditoría inmutable y todos los registros reales. No producción ni merge a main.
