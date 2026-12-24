---
type: spec
status: planned
approval: approved in autopilot; user prompt explicitly accepted
reference: Prompt completo del chat, aprobado expresamente 2026-12-03
timestamp: 2026-12-03T17:10:00Z
---
# Registro de personas
## What the user can do
AC1 Crear/editar expedientes con nombre, apellido, cédula única normalizada, nacimiento o edad declarada, ocupación, observaciones y foto opcional JPG/PNG/WebP <=5MB por carga o cámara.
AC2 Buscar sin distinguir tildes, ordenar, paginar y ver historial individual, estado dentro/fuera y sucursal actual.
AC3 Registrar ingreso, salida, reingreso y traslado cerrando origen primero. Conservar historial. Impedir futuros, salida anterior, dos abiertos y superposiciones incluso ante concurrencia.
AC4 Administrar Central, San Miguelito, Chorrera, Chiriquí y nuevas sucursales; desactivadas conservan historial y permiten salidas.
AC5 Cuentas individuales autenticadas, sin registro público, con roles administrador/operador/consulta y sucursales asignadas; exportación otorgable. Evitar desactivar último administrador. Revocar permisos inmediatamente.
AC6 Panel por sucursal: presentes, ingresos/salidas del día y últimos movimientos. Fechas America/Panama.
AC7 Reportes de personas, presentes, ingresos, salidas, historial, por sucursal y resumen diario; Excel y PDF filtrados con fecha, usuario y paginación PDF; cédulas texto y fórmulas neutralizadas.
AC8 Correcciones y anulaciones solo administrador, motivo obligatorio y auditoría inmutable de valores anteriores/nuevos; no borrar datos con historial.
AC9 Fotos privadas y validación real; permisos servidor, validación, errores claros, transacciones.
AC10 Copias automáticas base+fotos, restauración documentada y probada; conservación configurable sin borrado automático por defecto.
AC11 Interfaz española responsive accesible con cámara alternativa, estados de carga/error/vacío y prevención doble envío.
AC12 Entrega código, instalación, administrador inicial seguro, configuración sin secretos, manual, pruebas y límites.
## What result they get
Referencia aprobada: prompt completo. Ejemplo verificable: Ana con cédula 8-1-2 ingresa Central, no puede volver a ingresar sin salir; sale, reingresa Chiriquí y conserva dos visitas. Usuario consulta no modifica ni exporta sin permiso.
## What it must respect
Constitución y prompt; no duplicar expedientes por sucursal, no modificar estado manualmente ni sobrescribir visitas.
## How it proves it
Pruebas automáticas SQL/API de AC1-10; revisión visual AC11; build/typecheck y manual AC12. Evidencia en verificación.
## Non-goals / out of scope
Biometría, pagos, torniquetes, notificaciones a terceros y datos reales precargados.
## Points to clarify
- **suposición tomada** — Acceso mediante cuentas ChatGPT gestionadas por plataforma, sin contraseñas locales. Recuperación y sesiones del proveedor. Aplicación mantiene usuarios invitados por email y roles.
- **suposición tomada** — Primer administrador: únicamente identidad autenticada del propietario en Site inicialmente privado; alta inicial atómica y sucursales iniciales mediante acción de configuración.
- **suposición tomada** — Fotografías sin recorte obligatorio; edad máxima 120; límite 5 MB.
- **suposición tomada** — Conservación configurable expresada en días; no borra automáticamente.
- **suposición tomada** — Copia diaria automática al utilizar la aplicación y copia manual completa; documentar disparador y límites de inactividad si plataforma no ofrece cron.

## Problem & why
Se necesita consultar quién está dentro de cada sucursal y conservar expedientes e historial sin duplicarlos.
## Cost of not building it
El control manual deja ingresos abiertos y dificulta reconstruir visitas y responsables. No se ha cuantificado su costo económico.
## The cheapest alternative
Una hoja compartida y carpetas privadas de fotos resuelven un registro básico. El usuario solicitó una aplicación con controles de concurrencia, permisos y auditoría.
## Goals
Registrar personas una vez, conservar visitas y conocer presencia por sucursal con acceso restringido y reportes.
## Users & context
Administradores gestionan sucursales y usuarios; operadores registran entradas/salidas; consulta revisa según sucursales asignadas.
## Behaviour
Al buscar una cédula existente se abre su expediente. Al ingresar queda dentro; al salir queda fuera. Un nuevo ingreso conserva el historial y un ingreso duplicado se rechaza. Errores muestran mensajes sin detalles internos.
## Acceptance criteria
AC1-AC12 en la sección What the user can do constituyen los criterios verificables; cada uno debe vincularse a prueba o evidencia de ejecución.
