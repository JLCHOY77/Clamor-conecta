---
type: spec
title: Preparación y estreno de producción
slug: produccion-amplify
status: shipped
pr: https://github.com/JLCHOY77/Clamor-conecta/pull/1
deployment: n38ynpiwka
branch: migracion-amplify
timestamp: 2026-12-24T15:00:00Z
approval: preparación automática y publicación del alcance final aprobada expresamente el 2026-12-24
---
# Clamor Conecta en producción

## Problem & why
El propietario terminó de revisar el registro, las fichas y sus exportaciones el 23 de diciembre. Solicitó continuar con producción al día siguiente y retomó el trabajo el 24. Al iniciar este alcance, el enlace disponible era el de pruebas y producción todavía no estaba inicializada.

## Cost of not building it
La operación seguiría usando un entorno que contiene el expediente ficticio solicitado para probar la ficha. Los accesos y registros reales no tendrían una separación clara de las pruebas.

## The cheapest alternative
Conservar únicamente el enlace de pruebas evita el estreno, pero mezcla pruebas con operación. Se recomienda producción separada, con las funciones ya aprobadas y sin nuevas prestaciones. Comprar un plan o automatizar respaldos amplía el alcance y queda fuera de esta entrega.

## Goals
Preparar una versión comprobada para uso real, conservar las pruebas y entregar un acceso administrado por el propietario, con las limitaciones de respaldo y capacidad explícitas.

## Users & context
Propietario y administradores de Clamor en el Barrio Panamá; responsables autorizados de cada sucursal. El usuario confirmó Ohio, PostgreSQL y alojamiento en Amplify.

## What the user can do
El propietario podrá ingresar a producción con JLCHOY77 o su correo autorizado. Podrá administrar las cuatro sucursales y registrar personas con ficha completa, consultar los expedientes permitidos, registrar movimientos y descargar o imprimir según sus permisos.

## What result they get
Referencia funcional: pantallas y disposición de botones aprobadas por el usuario el 23 de diciembre. Referencia del estreno: un enlace distinto del de pruebas, cuatro sucursales y cero personas/movimientos de ejemplo. La cuenta administradora tendrá el mismo nombre de usuario, pero su contraseña de producción se establecerá de forma privada porque las cuentas de ambos entornos son independientes.

## What it must respect
- Amplify en us-east-2; horario America/Panama; datos y fotos en PostgreSQL.
- Mantener el plan AWS FREE/ACTIVE; no contratar servicios ni cambiar a pago.
- Conservar el entorno preview y sus datos, sin trasladar el expediente ficticio a producción.
- Conservar marca, formularios, obligatoriedad, excepciones justificadas, sucursal obligatoria, permisos y exportaciones aprobados.
- Mantener registro público deshabilitado y propietario jlg477@gmail.com con alias JLCHOY77.
- No publicar ni fusionar a main sin aprobación explícita del alcance final; la preparación continúa en migracion-amplify.
- Ningún secreto, expediente o respaldo privado en Git, informes o registros técnicos.

## How it proves it
Ejecutar la suite existente con PostgreSQL local y Chrome, comprobar tipos y construir el paquete de Amplify. Comparar dependencias con avisos vigentes y documentar los avisos restantes sin reproducir ataques. Verificar producción solo después de la autorización: despliegue terminado, salud, migraciones, acceso del propietario, cuatro sucursales y ausencia de ejemplos. Conservar evidencia sin credenciales ni expedientes.

## Behaviour
Producción comienza vacía de personas y visitas. El propietario crea su contraseña mediante el proceso privado de la plataforma; una visita anónima no recibe información. Un fallo de despliegue no modifica preview. Un fallo al iniciar producción deja el estreno pendiente y se informa con evidencia, sin proclamar disponibilidad. Las copias manuales deben descargarse fuera de la base; no se anuncian copias automáticas inexistentes.

## Acceptance criteria
- AC1: inventario actual confirma preview conservado y producción separada; publicar no copia datos ni cuentas de pruebas.
- AC2: versiones de Next.js y React actualizadas a versiones corregidas; ningún aviso crítico sin resolver en componentes que se publiquen. Avisos restantes documentados con alcance y tratamiento.
- AC3: pasan las 183 pruebas existentes, comprobación de tipos y compilación Amplify; cambios revisados independientemente según riesgo.
- AC4: producción usa Ohio, variables del propietario, registro público cerrado y configuración de registros técnicos que no recolecta enlaces de recuperación completos.
- AC5: tras el estreno, JLCHOY77 accede como administrador; existen Central, San Miguelito, Chorrera y Chiriquí, sin personas o visitas ficticias.
- AC6: se entrega enlace vigente, limitaciones del plan y procedimiento de respaldo/recuperación; no se presenta el respaldo manual como automático.
- AC7: no hay publicación, cambio de plan, eliminación de preview ni merge a main sin la autorización correspondiente.

## Non-goals / out of scope
Nuevas pantallas, cambios de ficha, dominio propio, pagos, automatización de copias externas, copiar contraseñas entre entornos, traslado de Apolo Creed, retirar Cloudflare/Sites, reescribir historial Git o cambiar permisos de usuarios existentes.

## Points to clarify
- **suposición tomada** — review-after: estreno limpio con las cuatro sucursales originales; base: constitución sin ejemplos en producción y expediente de prueba explícitamente solicitado. Cualquier traslado de datos requiere un alcance distinto y no se ejecuta por inferencia.
- **suposición tomada** — review-after: enlace de Amplify, sin dominio adquirido; conserva la arquitectura elegida.
- **decisión diferida** — destino de copias automáticas y plan pagado; se mantiene copia manual y límites gratuitos.
- **decisión resuelta** — el 2026-12-24 el usuario aprobó expresamente el alcance final para activar producción con cuatro sucursales, sin personas de prueba, JLCHOY77 y contraseña privada nueva, manteniendo preview y plan actual.

## Clarifications
2026-12-24, inventario inicial: revisión de las cinco categorías de clarify. Actor y permisos heredados; referencia visual aprobada; estado vacío especificado; preview preservado; comprobaciones ejecutables; prestaciones adyacentes excluidas. AWS confirma que los nuevos entornos no copian filas ni usuarios. Cuenta FREE/ACTIVE comprobada en vivo. En ese momento producción no tenía rama de backend, variables ni despliegue.

## Resultado aceptado
Estreno n38ynpiwka publicado en https://clamor-conecta.amplify.app desde d8fc1abe0c0c5686a9f1fca54fe42c9c65406aa2; sin merge a main. Las autorizaciones del estreno y de los registros técnicos constan en el progreso. Tras recibir el correo, el propietario confirmó «si logre ingresar». Alcance completado, con evidencia y límites en [verificación](../verifications/produccion-amplify-2026-12-24.md) y [guía de operación](../releases/produccion-amplify.md).
