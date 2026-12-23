---
author: Jose Luis Garcia Choy
branch: migracion-amplify
status: in-progress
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
- [ ] Revisión independiente y publicación verificadas.

## Evidence
Base33cdebcd1a87b93c279cede990ef4eb1526b58c6. Captura humana muestra Apolo/Fuera/guion; ficha Central confirmada en la tarea anterior. El cambio es de presentación de una relación ya existente, sin registrar un ingreso para rellenar la columna.

RED observado en `/private/tmp/clamor-branch-red.log`: intake_branches indefinido en API y columna Sucursal ausente en Chrome. Corrección: relación de sucursales con ficha agregada por persona y limitada por el scope existente; current_branch conserva su semántica de visita abierta. Componente muestra ingreso activo o fichas con etiquetas explícitas, sin datos ficticios nuevos.

GREEN169/169,0 omitidas en `/private/tmp/clamor-branch-green.log`, Chrome y PostgreSQL temporal. Tipos y buildAmplify aprobados. Se comprobó nombre actualizado de una sucursal inactiva, ficha sin ingreso, varias fichas, ingreso y salida, ausencia de ficha, administrador, consulta y operador. Captura ficticia `/private/tmp/clamor-branch-capture/sucursal-ficha.png` inspeccionada: Central/Ficha visible junto a Fuera. Riesgo del delta1 (`risk --base HEAD` sobre los tres archivos funcionales); una revisión fresca requerida. No cambio de permisos ni persistencia.

## Next
Revisar la candidata exacta y publicar en la vista previa autorizada.
