# Acceso por usuario publicado — 2026-12-23

Vista previa: https://preview-huw3--clamor-conecta.amplify.app. Usuario propietario configurado: JLCHOY77; correo jlg477@gmail.com. Misma contraseña para ambos identificadores. No se leyó ni cambió la contraseña del propietario.

## Publicación observada
- Fuente funcional revisada9468539; documentación previa197c178. Rama migracion-amplify publicada en PR1, sin fusionar a main.
- Aplicación clamor-conecta, preview, Ohio/us-east-2. Despliegue xhp9qmi265 SUCCEEDED, terminado2026-12-23T09:37:38-05:00.
- Migración aditiva20261223140000_usernames aplicada; las dos anteriores reconocidas y omitidas. Compilación Linux y publicación aprobadas por Amplify.
- CLAMOR_OWNER_USERNAME=JLCHOY77 verificado en preview. Cuenta AWS FREE/ACTIVE antes y después. No se cambió plan ni se publicó producción.
- AccessLogConfig y WafLogConfig siguen null. Los logs de base de datos son independientes de los registros de acceso HTTP.

## Pruebas reales en Amplify
Ejecutadas con dos cuentas ficticias, contraseñas aleatorias solo en memoria y rol viewer. Script temporal excluido de Git: .local-tools/username-preview-smoke.mjs.

1. Formulario publicado muestra «Usuario o correo electrónico».
2. Usuario desconocido y contraseña incorrecta producen401 y el mismo cuerpo genérico, sin revelar correo.
3. Alias con mayúsculas y espacios exteriores, y correo, autentican la misma cuenta con la misma contraseña.
4. Cookie nativa HttpOnly, Secure, SameSite=Lax, Path=/; identidad comprobada con el SDK oficial. API privada devuelve200 para la cuenta autorizada.
5. Cierre de sesión devuelve200; reutilizar la cookie anterior devuelve401.
6. Cuenta desactivada no inicia sesión por su alias.
7. Cambiar de cuenta desde una cookie de formato anterior no conserva otra identidad en el navegador.
8. Cierre de sesión también revoca sesiones del formato anterior.
9. Filas y cuentas ficticias eliminadas. Consulta posterior: settings=0, people=0, users=0. No se crearon personas ni se inicializó el sistema en nombre del propietario.

Resultado PASS. Comprobación HTTP/SDK, no recorrido visual en navegador ni acceso con la contraseña real del propietario.

## Evidencia local y revisión
130/130 pruebas,0 fallos/omisiones en la repetición exacta. La primera ejecución tuvo una desconexión PostgreSQL durante la limpieza de una prueba existente; no se cambió fuente antes de repetir. Typecheck, build:amplify y diff--check aprobados. Registros temporales /private/tmp/clamor-username-r2-{full-test-retry,typecheck,amplify-build}.log.

| Criterio | Evidencia |
| --- | --- |
| AC1 | Formulario real enviado en prueba local; contraseña intacta; usuario/correo equivalentes comprobados también en AWS |
| AC2 | Formato ASCII3–32, normalización e índice único probados con PostgreSQL y concurrencia |
| AC3 | Reserva de propietario, setup, listado/edición y permisos administrativos en integración |
| AC4 | Origen/tamaño, cuotas persistentes independientes, cookies, cuenta inactiva y revocación local/real |
| AC5 | Respaldos antiguos, null explícito, cuentas existentes, intercambios/cadenas y rollback en PostgreSQL |
| AC6 | Suite, tipos/build, panel independiente de tres lentes y prueba real con eliminación de fixtures |

[Revisión final](../reviews/acceso-usuario.md): APPROVE WITH NITS.14 observaciones →9 únicas confirmadas;8 corregidas y1 seguimiento no bloqueante L40 para incorporar dos combinaciones como regresiones permanentes. Ambas combinaciones aprobaron en comprobaciones independientes contra el código publicado. No se afirma cobertura exhaustiva.

Escaneo de patrones de credenciales conocidos:0 coincidencias. Autoría humana, sin trailers de IA. Fuente publicada excluye sesiones, herramientas privadas, PDF y respaldos. El panel final queda vinculado a197c178, cuya única diferencia respecto a9468539 es documentación del cierre.

## Próximo paso y límites
El propietario confirmó ambos correos y su cuenta está verificada. Debe entrar con JLCHOY77 o su correo e «Inicializar mi sistema». Si no ha establecido contraseña, el formulario mantiene «Establecer o recuperar mi contraseña». La recepción de los correos no prueba que haya elegido contraseña.

Después de inicializar, completar en AWS el recorrido positivo de permisos por sucursal, ficha, foto, reportes y restauración; su evidencia integral actual es local. Copias externas automáticas pendientes de destino. Despliegue automático desde GitHub pendiente: esta vista previa se publicó desde fuente con la CLI de Amplify.
