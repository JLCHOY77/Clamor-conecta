# Progreso Amplify
Implementación autorizada por el usuario. Rama migracion-amplify. Spec/plan consolidados, sin descartar trabajo previo.

## Estado vigente — 23-12-2026
Publicación autorizada y ejecutada. [PR1](https://github.com/JLCHOY77/Clamor-conecta/pull/1) abierta; [vista previa](https://preview-huw3--clamor-conecta.amplify.app) publicada mediante Amplify en Ohio, despliegue njs8qpmfvq SUCCEEDED. Backend PostgreSQL y dos migraciones activos. Comprobaciones reales de sesión, base, restricciones y cierre de sesión aprobadas; prueba ficticia eliminada. Cuenta propietaria creada y enlaces solicitados. Falta confirmación de correo, contraseña e inicialización por el propietario; después se completa el recorrido funcional en AWS. FREE/ACTIVE, producción sin despliegue y sin cambio de plan. La integración GitHub automática no está conectada. Ver [evidencia](../verifications/preview-amplify-2026-12-23.md). Los apartados siguientes conservan la cronología anterior.

## Decision queue
- [review-after; bloquea solo automatización externa] Q1 — Elegir destino externo de copias automáticas antes de habilitar automatización; descarga y restauración manual implementables, T3.
- [review-after] Q2 — Capturar firmas gráficas sin afirmar certificación legal; campos opcionales del PDF, T4.
- [review-after] Q3 — Suposición: edición confidencial solo administrador, responsables solo consulta aprobada, T4.
## Evidencia
Dependencias originales instaladas mediante npm ci. Ningún despliegue nuevo realizado.

## Implementación y verificación local
- T1: esquema PostgreSQL17, adaptador SQL transaccional y restricciones de concurrencia; API directa sin permisos sobre tablas de aplicación.
- T2: acceso Better Auth verificado por servidor, propietario inicial configurado, cuentas aprovisionadas por administrador y recuperación de contraseña.
- T3: fotos privadas bytea recodificadas; respaldo integral manual y restauración transaccional con cuentas importadas inactivas.
- T4: ficha por persona/sucursal, contactos, firmas gráficas y consulta confidencial por permiso explícito.
- Suite integrada: 90 pruebas PASS, ninguna omitida. PostgreSQL17 local real; solo identidad/provisión AWS simuladas en integración.
- `npm run typecheck`: PASS.
- `npm run build:amplify`: PASS con Next16.3.4/Webpack; genera `.amplify/deployment-manifest.json`, static y compute. Turbopack bloqueado por permisos de puerto del entorno; Webpack es alternativa oficial de Next.
- Paquete compute ejecutado localmente en loopback: `/` y `/login`200 con marca; `/api/state`503 controlado sin configuración de backend. Esto no demuestra sesión AWS real.
- Revisión independiente en curso: correctness/security/tests, ronda1. Snapshot fuente SHA2561624561f17f125b8d88a3e63f3a9f216905387d2d3d6c7c7a51ac80a43093cad; migrador local/docs añadidos después para incluir al cierre.
- No se subió código ni se desplegó. Cuenta/región y plan no modificados. Falta probar backend real y autorización del alcance final antes de publicar.

## Revisión, ronda1
El panel detectó incompatibilidad de la carga integral de restauración con el límite HTTP6MB de Amplify. Verificador independiente confirma por flujo y cuota oficial. Corrección estimada: hasta550 líneas para carga temporal fragmentada, validación, pruebas y cliente; mantiene restauración completa y transaccional. El comando `sello budget` no aplica porque este proyecto no tiene una instantánea sello congelada; no se habilita un sello nuevo durante la corrección. Otras observaciones están en verificación independiente.

## Correcciones y validación
- Hallazgos confirmados corregidos con pruebas: permiso de foto al revocar, nombres de migración14UTC, transporte de restauración1MiB, restauración de cinco firmas, fidelidad de referencias del PDF y comprobación HTTP/contenido restaurado.
- 103/103 pruebas PASS, typecheck PASS, build Amplify PASS tras las correcciones.
- [review-after/producción] Q4 — Desactivar y verificar tasas de entrega de logsHTTP antes de probar recuperación real en producción, porque el proveedor usa token en query. `no-referrer` ya aplicado; procedimiento documentado. No ejecutar cambios cloud hasta autorización del despliegue.
- La guía review se aplicó con panel de tres perspectivas y verificador separado por observación. Ronda2 limitada a la divergencia en curso.

## Pausa solicitada por el usuario
22-12-2026: continuar mañana. Trabajo guardado sin publicar.104 pruebas, typecheck y buildAmplify aprobados. Ronda3 interrumpida al cerrar dictámenes; seguridad final sin hallazgos, corrección41 pruebas focalizadas aprobadas, pruebas sin hallazgos por trazado y2 pruebas cliente. Consolidación pendiente. Continuación detallada en CONTINUAR_AQUI.txt y evidencias-pausa/. No iniciar otro ciclo completo ni reiniciar presupuesto de revisión.

## Reanudación — 23-12-2026
- Manifiesto68archivos idéntico al aprobado;104 pruebas y build de ese estado conservados.
- Ronda3 cerrada: APPROVE WITH NITS; cero bloqueos, L31 menor registrado para mejora posterior.
- STS confirma cuenta451475820770. `app get` confirma backend null y preview/production sin URL. Git remoto continúa sin ramas.
- `freetier get-account-plan-state`: FREE/ACTIVE,100USD de créditos, vence2027-06-22. `list-plan-violations BASIC`: lista vacía. Esto no equivale a consultar directamente la suscripción de Amplify. La consola no pudo abrirse por indisponibilidad del controlador de navegador. No se cambió plan.
- `logs-config get preview`: CloudWatch/S3 de acceso, WAF y base no configurados.
- Empaquetado de fuente preparado con exclusión explícita de credenciales, archivos locales y entregas. Se construirá en Amplify para Linux; no subir paquete precompilado del Mac.
- Publicación pendiente de aprobación humana del alcance concreto, conforme a review para riesgo2.
