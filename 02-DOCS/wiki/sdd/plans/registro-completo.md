---
status: approved
branch: migracion-amplify
base: 0884562
approval: corrección y aclaraciones expresas, ejecución automática
---
# Plan de registro completo
## 0. Global Constraints
Preservar expediente real, cuentas, contraseña definitiva, visitas y datos; prueba real solo con fixtures propios eliminados. Preview Ohio, FREE, PR1 sin merge. Mantener confidenciales por sucursal; edición solo admin. No inventar valores/fotos/firmas ni publicar PDF/capturas con datos personales. No ampliar permisos ni reenviar mensajes.
## Causas observadas
Contador es article sin manejador. navigate conserva branch. Consulta people usa v.branch_id de la visita abierta para filtro. person.save solo guarda datos básicos y IntakeForm está separado/opcional. Lectura real de conteos:1 persona,1 sin visitas,0 fichas y0 visitas abiertas; sin lecturas de contenido privado.
## Diseño
Registro/edición completo dentro del flujo existente, reutilizando IntakeDocument y extracción pequeña de PhotoInput si hace falta. Catálogo cotejado con PDF y todos los conceptos privados como campos individuales, manteniendo textos antiguos para compatibilidad. Formulario carga ficha de la sucursal seleccionada con protección frente a respuestas tardías y permisos. Tras guardar, lista/detalle actualizados permiten encontrar la persona.

Actualización humana: sucursal obligatoria, activa/autorizada, sin excepción. En alta nueva empieza sin selección automática y requiere elegir una sucursal. En edición se puede cargar la ficha existente de una sucursal elegida; no mover ni borrar fichas de otras sucursales.

Motivos de excepción por campo como claves de texto acotadas y permitidas, separadas entre general/confidencial. No mapear datos privados a general. Campos de familiares admiten ausencia justificada de persona/fila y datos concretos; solicitar Padre, Madre, Cónyuge, Apoderado y Otros. Mantener contactos anteriores. Identidad esencial y edad/nacimiento conservan invariantes existentes. Fechas, emails, firmas e imágenes se validan si no hay excepción. No aceptar silenciosamente valores contradictorios junto con excepciones. Reglas de completitud separadas de validación de formato histórico usada por restauración.

Servidor: reutilizar guardas user/writer/personAccess/branchAccess. Separar guardado básico interno de la entrada pública; entradas públicas person.save/intake.save exigen completitud del ámbito editable. Endpoint de registro multipart con JSON y foto opcional para conservar límite5MiB sin subir el límite JSON global1MiB. Lectura de multipart acotada, foto procesada antes de transacción, persistencia conjunta con ficha y auditoría sin contenido confidencial. Si se comparte helper de foto/multipart, conservar comportamiento de rutas existentes. Sin migración salvo necesidad demostrada; tablas JSON existentes permiten campos/motivos.

Compatibilidad de transporte comprobada antes de congelar: Amplify limita la petición SSR a6MB. La interfaz prepara fotos grandes a un máximo3MiB antes del multipart, manteniendo selección de archivos de hasta5MiB y validación/recodificación final del servidor. Así deja margen para ficha, cinco firmas y envoltura de transporte. Probar foto válida grande y fallo de preparación sin pérdida del formulario. Fuente: [cuotas oficiales de Amplify](https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.html).

Listado: Personas usa asociación por ficha o historia no anulada; listado/contador de viewer coherentes con personAccess ya basado en fichas o visitas autorizadas. Tarjeta de personas abre listado completo accesible y limpia filtro heredado. No cambiar semántica de presentes ni crear visitas.
## Task T1 — corrección integrada
Un implementador posee formulario/catálogo/validación, servicio/consultas y pruebas relevantes. Raíz posee documentación, publicación y verificación real. Secuencia: reproducir tres fallos → inventario PDF y excepciones → guardado atómico → integración UI y navegación → controles finales. No refactorizaciones ajenas.
## Interfaces
Consumir estructuras GeneralIntake/FamilyContact/IntakeResponse actuales y extenderlas de forma compatible. Mantener GET /api/intake y ruta de acción; registro multipart produce {ok:true,id}. GET de ficha nunca exige completitud histórica. Guardar rechaza omisiones según rol; backup/restore valida forma sin reinterpretar como dato completo. Cualquier ajuste de firma exacta queda documentado en implementación.

Contrato concreto acordado durante implementación: POST /api/registration multipart contiene `payload` JSON de los datos básicos, branch_id, general y confidential autorizado, más `file` opcional. Los motivos se representan en general.exceptions y confidential.exceptions como mapas de claves permitidas a {kind:'No dispone'|'No aplica',reason:string}; esa estructura conserva tipo y motivo sin confundirlos con valores válidos. El validador mantiene separación de ámbitos y acotación de mapas/textos. person.save mantiene JSON del mismo contenido y intake.save valida completitud contra el expediente guardado. Sin API alternativa de escritura básica incompleta.
## Testing
Inventario esperado independiente del catálogo. Prueba funcional de componentes montados/navegador: abrir Registrar/Editar desde Dashboard, todos los apartados, campo faltante, motivo vacío, excepción válida, envío y recarga. Contador click/teclado y persona sin ingreso; filtros ficha/salida y aislamiento viewer. API PostgreSQL: incompleto sin escrituras, válido, excepción inválida, privados prohibidos, photo/firma malformada, duplicado y rollback, conservación de datos históricos/restore. Pruebas existentes adaptadas sin borrar aserciones de comportamiento. Suite serial, tipos, build:amplify.
## Review Workload Forecast
Objetivo <=1600 líneas y20 archivos funcionales, riesgo2 por reglas de acceso y persistencia. Máximo3 rondas de registro-completo/T1, tres lentes independientes. Corregir fallos funcionales confirmados; no prolongar rondas por preferencias. Publicación final sujeta a evidencia real del nuevo flujo.
## Reversión
No borrar ni migrar datos reales. Campos JSON son aditivos. Mantener guard de contraseña temporal vigente; una reversión de este incremento no retrocede al acceso anterior. La versión anterior no entiende claves de excepción nuevas para guardar/restaurar; conservar compatibilidad lectora/validadora o evaluar antes de revertir.

## Correcciones de revisión R1
Estimación adicional400 líneas incluidas regresiones. Para conservar el expediente compartido, bajo bloqueo de persona se rechaza409 borrar ocupación/nacimiento conocidos si otra ficha depende del dato y carece de excepción propia válida. Cambios de valor conocido y aportación de dato antes desconocido siguen permitidos; no se modifican otras fichas. La edición de cada ficha usa el dato vigente y normaliza sus propias excepciones al guardar. Decisión técnica dentro de preservación de datos autorizada; no cambio de roles ni modelo.

## Correcciones de revisión R2 — última ronda ordinaria
La revisión encontró que el rechazo anterior dejaba sin ruta la corrección legítima a desconocido y producía una respuesta dependiente de fichas fuera del alcance del operador. Se sustituye por operación global explícita del administrador, dentro de la misma transacción y sin migración. Confirmación desmarcada y validada en servidor; motivos ya válidos se conservan, se añade el motivo expresamente aportado a otras fichas dependientes, sin cambiar ningún otro campo ni copiar confidenciales a auditoría. Para el operador, rechazo independiente de las demás sucursales antes de consultarlas. Corrección del supuesto R1, no modificación silenciosa de fichas.

Además: firma pendiente bloquea envío, guardado exitoso confirma antes del detalle con cancelación/plazo, contenido uniforme ignora relleno transparente, prueba positiva de otra ficha ya exceptuada. Estimación adicional<=300 líneas con regresiones; cualquier exceso debe justificarse. Ronda3 solo del delta desde946aa89, sin ampliar la búsqueda ni reabrir casos anteriores. Supuestos publicados en spec y cola review-after; alerta de AC4 atendida sin debilitar obligatoriedad/permisos.
