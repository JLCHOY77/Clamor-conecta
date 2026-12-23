# Progreso acceso por usuario
Base f608bc9, rama migracion-amplify. Requisito y JLCHOY77 confirmados por usuario.
## Decision queue
- [review-after] Q1 — Formato ASCII3-32, sin distinción de mayúsculas; ayuda visible en el formulario.
- [review-after] Q2 — Cuentas históricas sin alias mantienen acceso por correo; administrador asigna al editar.
## Estado
Especificación y plan preparados bajo ejecución automática. Implementación y comprobaciones pendientes.

## Preparación y verificación de contexto
Spec gate PASS. Usuario JLCHOY77 confirmado expresamente. Propietario ya verificó correo; no hay inicialización ni personas en preview. T1 delegado como una sola unidad acoplada; raíz conserva documentación y comprobaciones cloud. Panel de tres lentes pendiente del diff verde.

## T1 — Código congelado para revisión
- 121/121 pruebas PASS, sin omisiones; typecheck/build:amplify/diff--check exit0.
- Rojo observado: ruta provisional501 frente200 y normalización sin recortar espacios; corrección y pruebas adicionales.
- Alias privado único, reserva de propietario, migración aditiva, gestión administrativa, respaldo histórico, cookie HttpOnly y logout legacy.
- Límites persistentes:20 intentos/cuenta/15min y200 globales/min; proveedor todavía no comprobado con las nuevas rutas en AWS.
- Evidencia temporal: /private/tmp/clamor-username-{tests,typecheck,build,status}.log.
- Riesgo previsto2; panel independiente del incremento contra f608bc9 pendiente.
