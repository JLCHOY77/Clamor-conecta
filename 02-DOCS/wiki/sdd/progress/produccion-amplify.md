# Progreso — producción
Fecha: 2026-12-24. Base de preparación: 1e28f2744f7bec92a19b173bcb1c118d756a1c7e, migracion-amplify.

- [x] T1: inventario solo lectura. AWS FREE/ACTIVE, backend READY; production sin rama, URL ni variables. HTTP logs producción activos al 5%; registros de base activos. Preview: 1 persona, 1 visita, 4 sucursales, 1 usuario activo, 1 ficha. Ningún expediente descargado.
- [x] Comprobación base: 183 pruebas, 183 pasan, 0 fallan; typecheck y build:amplify correctos.
- [ ] T2: dependencias corregidas, 183/183 pruebas, tipos y build correctos. Auditoría: 0 críticos; revisión independiente APPROVE, 0 hallazgos en ronda 1. Pendiente calificación en preview AWS autorizado. Lint global no aprobado, limitación documentada.
- [x] T3: [procedimiento concreto de publicación y recuperación](../releases/produccion-amplify.md), sin ejecutarlo.
- [ ] T4: producción publicada y verificada.
- [ ] T5: acceso del propietario confirmado.

## Decision queue
- P1 blocking: autorización del estreno de producción con su alcance final. Preparación independiente sigue autorizada. No implica permiso para cambiar a pago ni merge a main.
- P2 review-after: producción limpia con cuatro sucursales; Apolo Creed se conserva en preview. Base: constitución sin ejemplos y solicitud de ejemplo explícita.
- P3 review-after: usar dominio asignado por Amplify y respaldo manual. No hay destino de copia automática ni servicio pagado contratado.

## Evidencia inicial
- `/private/tmp/clamor-production-checks.log`: suite base y compilación.
- `/private/tmp/clamor-production-npm-audit.json`: 44 avisos por paquetes, árbol completo.
- `/private/tmp/clamor-production-runtime-audit.json`: 18 avisos por paquetes con omit=dev.
- AWS CLI 2.44.7: documentación de deploy confirma rama production automática y base vacía para el primer despliegue.
- Fuentes: [backend AWS](https://docs.aws.amazon.com/amplify/latest/userguide/backend-database.md), [precios y límites](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md).

## Revisión y reproducibilidad
Head funcional 384e66d22d4e5c02df19bd8b9957f59191e6571d. [Revisión independiente](../reviews/produccion-amplify.md): APPROVE, 0 hallazgos. npm ci --dry-run --ignore-scripts correcto; manifiesto/lock coinciden. Comprobación limitada de patrones de secretos del diff de dependencias sin coincidencias; no equivale a un escaneo completo.
