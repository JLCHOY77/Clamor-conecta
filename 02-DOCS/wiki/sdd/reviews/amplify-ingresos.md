# Revisión integrada Amplify

Riesgo2: acceso, datos sensibles y migraciones. Tres perspectivas independientes: corrección, seguridad y pruebas. No hubo despliegue, push, cambio de plan ni pruebas de sesiones AWS reales.

## Ronda1
Estado fuente inicial: manifiesto SHA256 `1624561f17f125b8d88a3e63f3a9f216905387d2d3d6c7c7a51ac80a43093cad`.
11 observaciones reportadas →9 únicas →8 confirmadas por verificadores independientes;1 no demostrada como defecto.

| Hallazgo | Verificación y resultado |
| --- | --- |
| Fotos del autor después de quitar sucursales y cambiar rol | Confirmado. Autoría provisional ahora exige operador con asignación vigente. Prueba HTTP falla antes con200/403 y pasa después. |
| Restauración >6MB rechazada por Amplify | Confirmado. Transporte de1MiB por petición, staging privado con dueño/caducidad/límites, finalización atómica. Pruebas de archivo8MB, concurrencia lógica, errores y revocación. |
| Nombre de migración inválido en Amplify | Confirmado. Nombres14dígitos UTC; preparador local rechaza nombres incorrectos. SQL ejecutado en PostgreSQL real. |
| Cinco firmas válidas impiden restaurar | Confirmado. Límite de ficha restaurada alineado con entradaAPI; pruebaHTTP guarda/exporta/restaura y compara las cinco firmas. |
| Referencias originales del PDF omitidas | Confirmado. Apartado de referencia visible solo con permiso; incluye rótulos sin clasificar personas ni interpretar «SECTORIO». |
| Cobertura incompleta de despachoHTTP | Confirmado. Prueba atraviesa handler real, registra ficha, lee resultado y comprueba permisos efectivos. |
| Cobertura de contenido restaurado | Confirmado. Comparación profunda de ficha y antecedentes después de restaurar en PostgreSQL vacío. |
| Token de recuperación en URL/logs de producción | Confirmado como defecto operativo antes de producción. `no-referrer` aplicado; desactivar/verificar entrega de logs queda como condición previa a habilitar recuperación real. No se cambiaron recursos AWS. |
| Cookie legible por JS en SDK oficial | No demostrado como vulnerabilidad alcanzable. Modo cliente entrehosts documentado AWS, sin ruta nueva de script no autorizado identificada; posible endurecimiento futuro con sesiones HttpOnly desde servidor. No bloquea implementación. |

Los informes ciegos están junto a este archivo. Una ejecución del revisor de pruebas se interrumpió al emitir el informe; el revisor finalizó sus resultados funcionales ya reproducidos sin nuevos experimentos. No se atribuye evidencia de nube a pruebas locales.

## Ronda2
Solo divergencia tras correcciones y preparador local final. ManifiestoSHA256 `4c3dc4372375d10d92c28a7517492ad797657878c7a4f331b52ec6ae2a8f405e`.
Validación previa al panel:103 pruebas PASS, TypeScript PASS, build Amplify PASS. Tres revisiones de divergencia completadas; resultado y correcciones debajo.

## Límites de entrega
El artefacto `.amplify` y las migraciones están preparados localmente. Falta provisionar/verificar backend real, correo, sesión y migraciones en vista previa. Antes de producción, verificar logsHTTP desactivados para proteger enlaces de recuperación. Copias automáticas externas pendientes de destino. No hay datos reales usados en pruebas.

### Resultado ronda2 y correcciones finales
Tres revisores coincidieron en la falta de `await` en la nueva ruta de carga; un verificador independiente confirmó que errores403/400 salían de la capturaJSON. Corregido y reproducido con prueba HTTP negativa. Otro verificador confirmó el caso residual de foto al reasignar operador conservando otra sucursal: la excepción del creador ahora solo existe antes de cualquier visita o ficha. La prueba HTTP registra ficha, reasigna y exige403.

El hueco de comparación de bytes del cliente se confirmó por revisión independiente. La prueba ahora utiliza bloques distintos y comprueba sus bytes exactos. Se atendieron además dos detalles no bloqueantes: cinco firmas con imágenes distintas y comparación con el envío original; compatibilidad JSON con marca UTF8 inicial. El flujo de restauración positivo ahora utiliza el cliente real fragmentado, el handlerHTTP real y PostgreSQL.

El aviso del registro sobre AC6/AC7 repetidos llevó a aclarar el método de demostración en `analysis/amplify-ingresos.md`. Se reforzó la frontera HTTP y no se modificaron criterios, permisos ni alcance para lograr aprobación.

## Ronda3
Divergencia113 líneas, manifiestoSHA256 `322a01ed16f2da1ef5d3ffbf489ef6611f018cdfdda3a6f4bddbc9fd78f27413`. 104/104 pruebas PASS, typecheck PASS, build Amplify PASS, `git diff --check` PASS. El manifiesto de alojamiento contiene `no-referrer`. Revisión final de divergencia completada el 23-12-2026.

## Dictamen de cierre — 23-12-2026
APPROVE WITH NITS. Cero bloqueos y una observación menor en la ronda3. Los68 archivos de código/configuración del manifiesto conservan sus bytes; no se repitieron los104 tests ni la compilación porque no hubo cambios funcionales. Seguridad y pruebas cerraron sin hallazgos. Corrección conservó41 pruebas focalizadas y typecheck aprobados.

L31 queda registrado como mejora posterior: durante el primer guardado simultáneo de una ficha, la lectura de la foto puede devolver403 transitorio; el reintento funciona. No concede acceso a otra sucursal ni pierde datos. El revisor reprodujo200/403/200 alrededor de esa intercalación.

Los artefactos de revisión son una capa sobre Git base `dffc6812f8cd6a326e608bc293146d97e42b6506`, no un repositorio autónomo. El archivo sin cambios `scripts/backup-verify.mjs` tiene SHA256 `865647411fa58b68b2c44264aad069ce12457adc2795febf97e6a89aecae3c00`.

Fuera del código revisado, se añadió `.amplifyignore` y se ampliaron exclusiones Git para evitar subir credenciales locales, estado del harness y entregas históricas. Se verificó que migraciones, código y recursos siguen incluidos. No se subió ni desplegó nada.
