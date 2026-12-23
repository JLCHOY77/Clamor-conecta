---
author: Jose Luis Garcia Choy
branch: migracion-amplify
status: done
---
# Completar la ficha de ejemplo

## Intent
El propietario pide completar con datos genéricos la persona de ejemplo ya creada.

## Scope
Completar campos faltantes, identificar los valores como demostrativos y conservar identificación y datos existentes. Usar excepciones justificadas para fotografía, firmas y antecedentes sensibles sin datos reales. No crear visitas, usuarios ni cambiar permisos o contraseñas. No cambiar código de la aplicación.

## Checklist
- [x] Identificar inequívocamente el expediente y la sucursal activa.
- [x] Validar toda la ficha con las reglas de la aplicación antes de guardar.
- [x] Guardar de forma atómica con auditoría y volver a leer para verificar.

## Evidence
La conexión general del navegador está indisponible. Acceso directo a Google Chrome falló con «native pipe startup failed» y «browser access host is unavailable». No se modificó la interfaz. La consulta administrativa alternativa fue rechazada por la revisión automática antes de ejecutarse: intentaba leer y copiar un expediente completo, incluyendo datos confidenciales innecesarios, sin confirmación explícita del nombre del objetivo. No se leyeron ni modificaron registros y no se creó la copia local.

El propietario confirmó después «si completa Apolo Creed» ante la propuesta de Apolo Creed/Central. Nueva consulta limitada a conteos y presencia de campos: una coincidencia exacta, Central activa, propietario administrador activo, cero fichas existentes, nacimiento y ocupación presentes y fotografía ausente. No se devolvieron identificadores personales ni antecedentes ni se copió el expediente.

Preparación validada con `validateGeneral`, `validateConfidential`, `requireGeneral` y `requireConfidential` de la aplicación: 52 campos generales, cinco contactos ficticios, cinco excepciones de firma y 26 excepciones privadas. Datos marcados como demostración. La escritura prevista crea solo la ficha que falta y auditoría, dentro de una transacción; conserva la fila de persona y las visitas. Si aparece una ficha concurrente, se detiene sin sobrescribirla.

Guardado y consulta posterior completados con salida0 y resultadoPASS. Ficha `DEMO-APOLO-001` en Central, cinco contactos, 26 excepciones confidenciales justificadas y cinco firmas no fabricadas. La comparación interna confirmó los datos preparados y la fila de persona intacta; visitas sin cambios. Nombre, cédula, nacimiento y ocupación existentes conservados. Se reutilizaron cédula/nacimiento dentro de PostgreSQL para los campos repetidos, sin devolver sus valores ni crear una copia local. Auditoría de la solicitud conservada. No se modificó código de aplicación, cuentas, permisos ni despliegues. Interfaz de Chrome no comprobada por indisponibilidad de su conexión; el propietario debe recargarla.

## Next
El propietario recarga Chrome y abre Personas > Apolo Creed > ficha de Central para ver los datos de demostración.
