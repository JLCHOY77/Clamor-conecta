---
author: Jose Luis Garcia Choy
branch: migracion-amplify
status: done
---
# ECC para Clamor Conecta

## Intent
Instalar ECC desde el repositorio solicitado por el usuario, para uso local de Codex en este proyecto. Reafirmar AWS Amplify como backend y base de datos, siguiendo el plan aprobado de migración.

## Scope
Instalación local de las guías para Codex, reglas comunes y TypeScript, y roles de lectura/revisión. Conservar RSC, sus instrucciones, sus enlaces y sus hooks. Registrar origen, versión y archivos para poder comprobar y retirar la instalación. No modificar la configuración global, seleccionar otro modelo, conectar servicios externos ni desplegar recursos AWS.

La aplicación conserva su implementación actual hasta ejecutar la migración aprobada por bloques. Amplify Gen 3 con PostgreSQL y Better Auth es el destino documentado; no sustituirlo por Gen 2/DynamoDB.

## Checklist
- [x] Revisar instrucciones oficiales y fijar revisión de ECC.
- [x] Instalar el contenido para Codex sin sobrescribir archivos existentes.
- [x] Comprobar archivos instalados, configuración y conservación de RSC.
- [x] Actualizar los puntos de entrada del proyecto con la decisión Amplify y el estado real.

## Evidence
- Rama observada: `migracion-amplify`; se trabaja en ella sin crear otra.
- Existen RSC 4.2.3 y perfil del usuario. No existe `.codex/config.toml` ni `.agents/` antes de instalar.
- El plan `migracion-amplify.md` registra aprobación del bloque 1 el 2026-12-11 y mantiene pendiente el bloque 2.
- El código y README aún describen Vinext, D1/R2 y autenticación de ChatGPT.
- Fuente ECC: https://github.com/affaan-m/ECC ; revisión descargada `40de59afeb0e345d880c9847ee7e4abaf77a918e`, versión declarada `2.2.3`.
- Fuente AWS consultada el 2026-12-22: https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html . Gen 3 incluye PostgreSQL administrado, Better Auth y Data API compatible con PostgREST.
- Instalación completada: 49 guías oficiales en `.agents/skills/`, 15 archivos de reglas en `.ecc/rules/`, tres roles adicionales `ecc_explorer`, `ecc_reviewer` y `ecc_docs_researcher`. Los roles heredan el modelo y solicitan solo lectura.
- Comprobación de integridad: los 142 archivos enumerados en `.ecc/manifest.json` coinciden con sus huellas. Los 301 archivos existentes de RSC/configuración no cambiaron. El contenido original completo de AGENTS.md se conserva como prefijo; hay un único bloque ECC añadido y una copia previa en `.ecc/backups/`.
- Prueba oficial `tests/ci/codex-skill-surface.test.js`, aplicada también a las guías instaladas: **4 pruebas aprobadas, 0 fallidas**. Comprueba nombres, metadatos y archivos de interfaz de Codex.
- Verificación real mediante servidor local de Codex (`skills/list`, `config/read`): **49 guías detectadas, ninguna desactivada, ningún error, los tres roles registrados**. No se abrió una conversación ni se invocó un modelo.
- `codex features list` finalizó correctamente. El intento con `--strict-config` no es compatible con ese subcomando; se verificó la carga real mediante el servidor local.
- La comprobación amplia `validate-skill-host-compat.js` del repositorio ECC no se ejecutó por falta de `js-yaml` en la descarga temporal; no se instalaron dependencias de ECC en la aplicación. La prueba específica de la superficie Codex sí pasó.
- Pruebas, compilación, análisis estático y escaneo de la aplicación: **no ejecutados**, porque el cambio solo instala configuración/guías y actualiza documentación; no cambia código ni dependencias de la aplicación, y no existe `node_modules` local. No se afirma validación del backend ni de producción.
- Actualizados README, CONTINUAR_AQUI, índice de la wiki, decisiones y plan de migración. Las cuotas y precios del plan anterior se marcan expresamente como no revalidados.
- `git diff --check` sin errores. `.ecc/`, `.agents/` y `.codex/` quedan excluidos del Git de la aplicación. No se realizó commit, push ni despliegue. Los archivos locales viajan con una copia completa de la carpeta, no con un clon Git.

## Next
Reabrir la sesión de Codex para que esta conversación incorpore las guías y roles nuevos. Retomar el bloque 2 del plan aprobado de Amplify: comprobar cuenta y región, almacenamiento de fotos y respaldos antes de crear el entorno de pruebas. La implementación actual continúa en D1/R2 y ChatGPT.
