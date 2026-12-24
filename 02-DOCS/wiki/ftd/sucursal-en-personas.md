---
author: Jose Luis Garcia Choy
branch: migracion-amplify
status: done
---
# Mostrar la sucursal de la ficha en Personas

## Intent
Petición: «si esta guardado en Central en esta pantalla donde dice Sucursal actual deberia aparecer». Apolo tiene ficha en Central, pero el listado muestra un guion porque solo consulta visitas abiertas. Corrección del listado dentro de la rama y publicación preview ya autorizadas.

## Scope
AC1 La columna pasa a Sucursal: muestra la sucursal del ingreso activo si existe; si está fuera muestra las sucursales con ficha y la indicación Ficha/Fichas. Sin ficha ni ingreso sigue el guion.
AC2 Varias fichas se muestran por nombre en orden estable, sin escoger arbitrariamente una principal. Se incluyen fichas históricas de sucursales inactivas y se usa el nombre vigente.
AC3 Los datos de fichas devueltos se limitan a las sucursales autorizadas del usuario. No cambian los permisos ni los campos de presencia, las acciones de ingreso/salida, los contadores, las visitas o los datos reales.
AC4 Probar API con PostgreSQL y la columna visible en Chrome: ficha sin ingreso, varias fichas, ingreso abierto y salida. Comprobar alcance por roles, tipos y build; revisión independiente y publicación en preview.
Fuera del alcance: redefinir sucursal principal, migraciones, modificar expedientes, autoselección de formularios o cambiar reportes.

## Checklist
- [x] Causa localizada: personSelect obtiene current_branch solo de visitas abiertas; Dashboard imprime ese campo o guion.
- [x] Regresión roja que demuestra el dato ausente y la columna incorrecta.
- [x] Corrección mínima, pruebas y compilación aprobadas.
- [x] Revisión independiente y publicación verificadas.

## Evidence
Base33cdebcd1a87b93c279cede990ef4eb1526b58c6. Captura humana muestra Apolo/Fuera/guion; ficha Central confirmada en la tarea anterior. El cambio es de presentación de una relación ya existente, sin registrar un ingreso para rellenar la columna.

RED observado en `/private/tmp/clamor-branch-red.log`: intake_branches indefinido en API y columna Sucursal ausente en Chrome. Corrección: relación de sucursales con ficha agregada por persona y limitada por el scope existente; current_branch conserva su semántica de visita abierta. Componente muestra ingreso activo o fichas con etiquetas explícitas, sin datos ficticios nuevos.

GREEN169/169,0 omitidas en `/private/tmp/clamor-branch-green.log`, Chrome y PostgreSQL temporal. Tipos y buildAmplify aprobados. Se comprobó nombre actualizado de una sucursal inactiva, ficha sin ingreso, varias fichas, ingreso y salida, ausencia de ficha, administrador, consulta y operador. Captura ficticia `/private/tmp/clamor-branch-capture/sucursal-ficha.png` inspeccionada: Central/Ficha visible junto a Fuera. Riesgo del delta1 (`risk --base HEAD` sobre los tres archivos funcionales); una revisión fresca requerida. No cambio de permisos ni persistencia.

## Next
Recargar Chrome para consultar la columna Sucursal publicada.

## Revisión independiente
Candidata74c4a8ef138dd995cfa28e777a1be08b0f5ce233. APPROVE,0 reportados →0 únicos, sin verificaciones de hallazgo pendientes. Revisor fresco branch_column_review:169/169 con Chrome/PostgreSQL, TSC sin emisión y diffcheck aprobados. Ledger sucursal-en-personas/T1, ronda1/3, lente correctness registrada sobre74c4a8e. Compilación Amplify aprobada por la raíz; no se atribuye comprobación de nube al revisor.

<details><summary>Informe de revisión independiente</summary>

# Revisión independiente de la columna Sucursal

Veredicto favorable de corrección para `74c4a8ef138dd995cfa28e777a1be08b0f5ce233`, comparado con `33cdebcd1a87b93c279cede990ef4eb1526b58c6`. Se revisaron el contrato humano y los criterios AC1 a AC4 de `02-DOCS/wiki/ftd/sucursal-en-personas.md`.

## Casos examinados

- **AC1. Columna y transición de presencia.** En Chrome, Central aparece con Ficha y estado Fuera. Dos fichas aparecen como Central, San Miguelito con Fichas. Al abrir el ingreso en San Miguelito, figura San Miguelito con Ingreso activo y estado Dentro. La salida vuelve a mostrar las dos fichas y el estado Fuera. Un expediente sin ficha y con visita cerrada conserva el guion. Se revisaron el componente `PersonBranch` en `app/dashboard.tsx:32` y las pruebas en `tests/integration.test.mjs:148` y `tests/integration.test.mjs:155`.
- **AC2. Orden y conservación histórica.** `lib/server/queries.ts:76` a `:80` ordena por nombre e identificador y consulta el nombre vigente, incluidos registros de sucursales inactivas. El índice único en `migrations/20261223000000_clamor.sql:61` permite una ficha por persona y sucursal. La prueba en `tests/integration.test.mjs:779` verifica el nombre nuevo tras renombrar y desactivar la sucursal. La prueba de navegador verifica el orden de dos fichas.
- **AC3. Fichas autorizadas, con ambos resultados de la regla de acceso.** Se siguió `/api/data` desde `lib/server/api.ts:47` a la consulta y a la regla de asignaciones en `lib/server/core.ts:58`. La prueba en `tests/integration.test.mjs:792` comprueba que el administrador obtiene las dos sucursales y que consulta y operador reciben su ficha asignada. Consulta recibe un arreglo vacío cuando solo hay ficha ajena y un 403 para el filtro por esa sucursal. Por lectura, un rol no administrador sin asignaciones aplica `0=1` a fichas. La respuesta incluye el identificador y el nombre de cada sucursal autorizada.
- **AC3. Presencia y consumidores existentes.** Se verificó la posición de los parámetros de fichas antes de los parámetros de presencia y filtro en `lib/server/queries.ts:81` y `:82`. El vínculo con la visita sigue exigiendo ingreso abierto y válido. La prueba por rol confirma que los campos de presencia para consulta siguen ocultos cuando el ingreso es en otra sucursal. Se revisaron también las acciones de la fila, la vista de presentes, los contadores y el reporte de Personas. El reporte en `lib/server/reports.ts:19` sigue leyendo `current_branch` y la comprobación de exportación por rol pasó.
- **AC4. Verificación ejecutada.** El comando entregado terminó con 169 pruebas aprobadas, 0 fallidas y 0 omitidas. La suite usó PostgreSQL temporal y Chrome real en modo sin interfaz. La identidad y el aprovisionamiento externo se sustituyeron por datos de prueba. El registro está en `/private/tmp/clamor-branch-independent-tests-local.log`. El primer intento encontró `EPERM` al abrir el puerto local. La ejecución autorizada resolvió ese bloqueo. TypeScript pasó con `node node_modules/typescript/bin/tsc --noEmit --incremental false`, que verifica tipos sin generar archivos. La comprobación de espacios del delta con `git diff --check` también pasó.

La compilación de Amplify y la verificación de la vista previa corresponden a la comprobación de entrega. Esta revisión se ejecutó con datos ficticios y las pruebas existentes, sin acceso a nube. El árbol de trabajo quedó limpio en la versión indicada.

```json findings
[]
```

</details>

## Publicación completada
AmplifypreviewOhio, despliegue q22n7ebm5vSUCCEEDED. Fuente funcional74c4a8ef138dd995cfa28e777a1be08b0f5ce233; checkout2d30bc24b221ddc9f0126a206055a877078d060d (solo documentación posterior). GitHub/PR1 actualizados, sin merge ni producción. AWSFREE/ACTIVE después de publicar.

Consulta remota de solo lectura con la misma proyección JSON de sucursales: una coincidencia de Apolo, intakeBranches=[Central], presencia actualinside/currentBranch=Central. La primera comprobación esperabaoutside del estado anterior y falló; la lectura acotada confirmó que el registro ya tiene un ingreso activo. No se creó ni modificó ese movimiento durante esta tarea. La columna publicada mostrará Central/Ingreso activo y, después de salir, Central/Ficha.

Interfaz y cambios de estado probados en Chrome local aislado; construcción Linux de AWS y proyección PostgreSQL remota verificadas. No se accedió al navegador del propietario ni se usó su contraseña. Sin migraciones, permisos nuevos ni modificaciones de expedientes.
