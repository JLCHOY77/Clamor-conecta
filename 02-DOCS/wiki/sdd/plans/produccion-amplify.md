---
type: plan
title: Plan de estreno de producción
slug: produccion-amplify
status: approved-in-autopilot
timestamp: 2026-12-24T15:00:00Z
---
# Plan de producción
Spec: [produccion-amplify](../specs/produccion-amplify.md). Preparación aprobada por modo automático; estreno autorizado expresamente y completado el 2026-12-24. Acceso personal confirmado por el propietario. Los estados de la tabla de secuencia describen la planificación inicial; el cierre consta en el progreso.

## 0. Global Constraints
- Amplify en us-east-2; horario America/Panama; datos y fotos en PostgreSQL.
- Mantener el plan AWS FREE/ACTIVE; no contratar servicios ni cambiar a pago.
- Conservar el entorno preview y sus datos, sin trasladar el expediente ficticio a producción.
- Mantener registro público deshabilitado y propietario jlg477@gmail.com con alias JLCHOY77.
- No publicar ni fusionar a main sin aprobación explícita del alcance final; la preparación continúa en migracion-amplify.
- Ningún secreto, expediente o respaldo privado en Git, informes o registros técnicos.

## 1. Context & constraints
AC1/4/5 exigen entornos y cuentas separados. AC2/3 exigen mantenimiento de dependencias y validación. AC6 conserva el respaldo manual ya aprobado. AC7 conserva el límite de publicación y gasto de la constitución enmendada. Rama actual autorizada, árbol inicialmente limpio; main abierto, sin nueva rama ni otra sesión escritora.

## 2. Architecture
Navegador → aplicación Next.js (interna, permisos y funciones) → backend Amplify de producción (externo, autenticación y PostgreSQL). Preview permanece en su backend separado. El despliegue usa el wrapper AWS existente y un commit comprobado; no se agrega integración Git ni CI.

Decisión principal: estrenar una base vacía de expedientes en el entorno production. Compartir el backend preview arrastraría pruebas y cuentas a operación. El proceso de setup existente crea las cuatro sucursales y asigna administrador solo al propietario verificado.

## 3. Interfaces & contracts
- Despliegue: commit comprobado + configuración production → deployment SUCCEEDED + URL o error explícito. Nunca cambia preview.
- Acceso: cuenta gestionada de producción + propietario verificado → setup único + administrador. La contraseña de preview no se copia ni se lee.
- Exportación de respaldo: administrador autenticado → JSON privado con datos/fotos/fichas; no incluye credenciales gestionadas. Recuperación existente solo sobre sistema vacío, validación e inactivación de otras cuentas.
- Registros técnicos: ajustar muestreo HTTP/WAF a cero antes de activar enlaces de acceso; no borrar la auditoría funcional. Revisar por separado los registros de base de datos sin imprimir consultas o datos.

## 4. Data model & flow
Mismas migraciones y entidades existentes, sin cambio de esquema. Se crean únicamente las estructuras y, mediante setup, propietario y cuatro sucursales. No se exportan expedientes reales para esta preparación. Autenticación de producción nueva y contraseña privada; nunca prometer la conservación de la contraseña de preview.

## 5. Testing strategy
| Criterios | Evidencia |
|---|---|
| AC1/7 | CLI de solo lectura, inventario de entornos y conteos mínimos preview; ausencia de cambios AWS durante preparación |
| AC2 | npm audit completo y omit=dev antes/después; versiones instaladas; alcance de avisos residuales documentado |
| AC3 | suite real PostgreSQL y Chrome, typecheck, build:amplify; revisión del diff exacto |
| AC4 | env get, logs-config get y nombres de variables, sin imprimir valores secretos; configuración auth versionada |
| AC5 | comprobación autenticada tras estreno y confirmación del propietario; no inferir acceso real de pruebas locales |
| AC6 | prueba existente de respaldo/restauración, explicación de límites y procedimiento escrito |

No se escriben reproducciones de vulnerabilidades. Se usan actualizaciones del proveedor y comprobaciones funcionales normales. La identidad externa se simula en tests locales; AWS y contraseña real necesitan comprobación independiente tras publicar.

## 6. Sequencing & dependencies
| Tarea | Estado inicial | Traza | Dependencia | Done-check | Riesgo previsto |
|---|---|---|---|---|---|
| T1 inventario | completo | AC1/4/7 | ninguna | CLI confirma READY, FREE/ACTIVE, production sin rama/URL/variables, conteos preview | solo lectura |
| T2 mantenimiento y validación | pendiente | AC2/3 | T1 | audit, 183 pruebas, tipos y build, revisión independiente; calificación de la misma versión en preview autorizado, sin alterar datos | tier 1 por rsc risk package.json package-lock.json |
| T3 preparar publicación | pendiente | AC4/6/7 | T2 | instrucciones exactas, límites, reversión y autorización concreta | documentación tier 0 |
| T4 activar producción | bloqueado aprobación | AC1/4/5/7 | T3 + autorización final | configuración leída de vuelta, deployment SUCCEEDED, health/migrations, cero ejemplos, propietario | configuración IAM/auth tier 2 si hay cambios de código |
| T5 entregar y comprobar acceso | pendiente | AC5/6 | T4 | URL, ingreso real del propietario, cuatro sucursales y guía de respaldo | lectura y flujo autorizado |

Comprobación T2: `bash /private/tmp/clamor-ficha-checks.sh` (suite existente, tipos, build Amplify y diff); mantener log resumido en la verificación. No cambiar pruebas para hacer pasar una actualización.

## 7. Risks & open decisions
| Riesgo | Mitigación |
|---|---|
| Dependencias con avisos vigentes | actualizar versiones corregidas compatibles, sin audit fix --force ni downgrade automático; anotar residuos |
| Cuenta vacía de producción | provisión autorizada, contraseña privada nueva, verificación real antes de afirmar acceso |
| Datos de prueba mezclados | backend separado; no copiar filas ni borrar preview |
| Pérdida de información futura | respaldos manuales fuera de la base; no afirmar recuperación puntual gratuita ni automatización existente |
| Registro de enlaces privados | muestreo HTTP/WAF revisado antes de autenticación |
| Límites gratuitos | confirmar plan, no elevar presupuesto; detener si AWS exige pago |
| Fallo inicial | no hay release de producción anterior; mantener sitio sin uso hasta resolver; preview intacto. Después del estreno, rollback de código no revierte datos |

Decisiones del estreno resueltas: publicación aprobada, ajuste de registros aprobado específicamente y acceso personal confirmado. No se habilitaron plan pagado, copias externas automáticas ni merge a main. No quedan decisiones bloqueantes para este alcance.
