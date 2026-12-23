# Verificación del acceso por usuario — 2026-12-23

## Alcance
Usuario seleccionado: JLCHOY77, cuenta propietaria jlg477@gmail.com. Un único acceso con usuario o correo y la misma contraseña. Ohio/us-east-2, vista previa solamente. La contraseña del propietario no se lee ni cambia.

## Estado comprobado antes de publicar
- Cuenta AWS451475820770: FREE/ACTIVE; sesión temporal disponible.
- Preview conserva AccessLogConfig=null y WafLogConfig=null. Logs de base de datos habilitados por AWS; no son registros HTTP.
- Correo propietario verificado, confirmado por consulta anterior de esta sesión y por el usuario. Su establecimiento de contraseña no se infiere de la recepción del correo.
- main remoto sigue endffc681; rama migracion-amplify publicada enf608bc9, PR1 abierta. Sin integración automática desde GitHub.

## Revisión y pruebas locales
Fuente inicial63cd5ee:121/121 pruebas, tipos y compilación Amplify correctos. Panel de tres lentes encontró7 defectos únicos confirmados de10 observaciones,0 blockers; correcciones completadas. [Evidencia de revisión](../reviews/acceso-usuario.md).

Pruebas de regresión en rojo observadas con PostgreSQL real: listado sin alias, restauración que descarta alias o ignora conflicto de cuenta existente, cuota incorrecta,429 del proveedor observable y revocación401 tratada como éxito. Registro temporal /private/tmp/clamor-username-r1-red.log.

## Prueba real prevista
Tras revisión y despliegue: crear dos cuentas ficticias verificadas, asignar alias y rol viewer en PostgreSQL, probar usuario/correo con idéntica contraseña, errores genéricos, inactividad, cookies, compatibilidad anterior y revocación efectiva. Eliminar filas y cuentas ficticias al terminar. No crear personas ni inicializar el sistema en nombre del propietario.

Estado: pendiente de completar; este documento no acredita todavía publicación del acceso por usuario.

Correcciones locales:125/125 pruebas,0 fallos/omisiones; typecheck y build:amplify exit0. Pruebas de cobertura rechazaron mutantes F7/F8/F9 y aprobaron al restaurar el original. Registros temporales /private/tmp/clamor-username-r1-{full-test,typecheck,amplify-build}.log. Revisión2 y despliegue aún pendientes.

## Resultado local final
Fuente funcional9468539:130/130 pruebas,0 fallos/omisiones en la repetición exacta tras una desconexión PostgreSQL de limpieza. Typecheck, build:amplify y diff--check correctos. Tres rondas de revisión:8 hallazgos corregidos y1 observación de cobertura no bloqueante registrada; APPROVE WITH NITS. Dos casos combinados adicionales de restore aprobaron contra el código congelado. Credenciales conocidas escaneadas:0 coincidencias; autoría humana y sin trailers de IA. La fuente pública excluye herramientas privadas, sesiones, PDF y respaldos.
