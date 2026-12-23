---
type: spec
status: approved
branch: migracion-amplify
timestamp: 2026-12-23T16:00:00Z
approval: solicitud de corrección y respuestas expresas de obligatoriedad y excepciones justificadas; modo automático vigente
---
# Registro completo y personas visibles
## Problem & why
La pantalla de registro/edición solo presenta datos básicos. La ficha completa está detrás del detalle de la persona, sin continuidad desde el registro. El contador de personas no navega y un filtro de sucursal heredado busca únicamente una visita abierta, ocultando expedientes nuevos o con salida.
## Users & context
Administradores registran la ficha completa del PDF de cuatro páginas. Operadores conservan edición general y responsables autorizados consulta confidencial por sucursal. El propietario ya usa el sistema y creó un expediente real; preservarlo.
## What the user can do
Abrir Registrar persona o Editar persona y completar todos los apartados del PDF en un mismo flujo. Cada dato solicitado debe tener valor válido o una excepción No aplica/No dispone con motivo. Encontrar inmediatamente la persona guardada y entrar al listado desde Personas registradas.
## What result they get
Formulario español por secciones: identificación/foto, inscripción/contacto, domicilio y contactos familiares, vinculación con Clamor, antecedentes privados y los dos compromisos con sus cinco firmas. Mensajes identifican campos incompletos y permiten llegar a ellos. El guardado correcto confirma un único expediente y su ficha en la sucursal seleccionada. Registrar una ficha no abre una visita automáticamente.
## What it must respect
Identidad y cédula única, fecha de nacimiento o edad declarada, permisos existentes, marca, historial y datos reales. Confidenciales y sus motivos de excepción solo en su almacenamiento/respuestas autorizadas. No copiar secretos en auditoría. Firmas solo de participantes; no aceptación legal automática ni clasificación de personas. La referencia textual del apartado D no presenta orientación sexual como delito o enfermedad. Sin modificar contraseñas, cuentas, producción ni plan AWS.
## Acceptance criteria
AC1 Personas registradas es un control accesible por ratón/teclado que abre Personas con filtros compatibles con su contador. Navegar a Personas no hereda silenciosamente el filtro de presencia de Inicio. Expedientes históricos sin visitas/fichas siguen visibles para admin en Todas las sucursales.
AC2 Filtrar Personas por sucursal considera ficha de esa sucursal o visitas no anuladas en su historia, aunque ya hayan salido. Personas presentes conserva solo visitas abiertas. Consulta permanece limitada a sucursales autorizadas, también en contador y fotos/detalle.
AC3 Registro y edición muestran todos los campos de las cuatro páginas, incluidos cada concepto confidencial y los cinco espacios de firma; no solo una referencia textual. Datos repetidos del participante pueden reutilizarse sin inventar respuestas. Los cinco roles de la tabla familiar se solicitan o justifican como no aplicables. Información extra histórica no se borra.
AC4 Antes de guardar, se debe escoger explícitamente una sucursal activa y autorizada. Es obligatoria y no admite excepción; registrar la ficha en esa sucursal no crea una visita. Cada campo PDF del ámbito editable tiene valor válido o motivo de excepción explícito no vacío. El servidor aplica la misma regla; no se puede omitir mediante solicitudes antiguas de person.save/intake.save. Identificación esencial y controles de acceso no son dispensables. Campos condicionados por Otros solo se exigen si corresponde. Foto y firmas admiten excepción justificada; no firmas fabricadas. Un operador no edita ni exceptúa confidenciales: completa el ámbito general y el administrador el privado.
AC5 Un guardado integra persona, ficha/sucursal, confidenciales autorizados y foto si se aporta en una transacción. Fallo de dato, imagen, permiso, unicidad o persistencia no deja persona incompleta, cambios parciales ni duplicados. Foto conserva límites y recodificación privada. Cuerpos de solicitud acotados.
AC6 Los expedientes/fichas anteriores incompletos siguen legibles; al editarlos se pide completar o justificar. Lectura, respaldos y restauración histórica admiten su formato previo. Excepciones y nuevos campos sobreviven guardar/recargar/exportar/restaurar sin copiar privados a secciones generales.
AC7 Pruebas reproducen contador sin acción, filtro que oculta la persona y formulario básico; luego demuestran el flujo real de UI con campos requeridos/excepciones, guardado y recarga, fotos/firmas, errores y aislamiento por rol/sucursal. PostgreSQL real, tipos/build, revisión independiente y recorrido real en preview con fixtures eliminados. No usar la contraseña del propietario ni cambiar su expediente como prueba.

Regla complementaria de AC4/AC5: retirar una ocupación o nacimiento ya conocidos es una corrección del expediente compartido. El administrador confirma expresamente su aplicación a todas las fichas; la confirmación empieza desmarcada. Se conserva cada motivo anterior válido y se añade a las fichas dependientes el mismo motivo indicado para la corrección. Nunca se modifican otros campos ni confidenciales. Sin confirmación no hay escritura. El operador puede completar campos inicialmente desconocidos con motivos y actualizar valores, pero retirar un dato conocido requiere administrador, con respuesta independiente de la existencia de fichas ajenas.

Regla observable de AC5/AC7: guardar se inhabilita mientras se prepara una firma. Un POST exitoso confirma y cierra el formulario sin depender de una lectura posterior; la carga del detalle exacto tiene plazo/cancelación y no interrumpe una navegación posterior.
## How it proves it
Inventario independiente de las cuatro páginas contra controles visibles y esquema de validación. Regresiones positivas y negativas de UI en navegador y API con PostgreSQL; fallo de persistencia comprueba rollback. Controles de pertenencia con fichas sin visitas y visitas cerradas. Revisión final y comprobación real separadas de mocks.
## Non-goals / out of scope
Reescribir roles, aceptar compromisos en nombre de personas, declarar firma certificada, inferir datos confidenciales, crear ingreso automático, rellenar la ficha real con datos inventados, borrar el ejemplo del propietario, cambiar contraseña o publicar producción. No reabrir rondas de clave-temporal/acceso-usuario.
## Points to clarify
- [human-approved] Todos los campos deben contestarse; excepción justificada cuando el dato no existe.
- [human-approved] Escoger sucursal es obligatorio al registrar una persona, sin excepción.
- [assumed] Se conserva el ámbito editable según rol: administrador completa también el apartado privado; otros no reciben ni escriben campos privados por esta exigencia.
- [assumed] Identificación esencial conserva requisitos previos; la fecha desconocida se justifica y utiliza edad declarada. Observaciones generales adicionales al PDF pueden seguir opcionales.
## Behaviour
No se confunden ficha y visita. Cambiar el filtro o guardar no inventa ingresos para hacer visible una persona. No enviar confidenciales al cambiar de sucursal sin recargar permisos. Los errores conservan lo escrito y señalan lo pendiente.
## Goals
Completar la ficha solicitada en el punto de registro y encontrar el expediente sin depender de presencia física.

## Clarifications — 2026-12-23, revisión en modo automático
- [suposición tomada / review-after] La excepción sobre un dato básico ya conocido afecta un expediente compartido. Se implementa una corrección global explícita del administrador para conservar consistencia y evitar que una respuesta condicional revele fichas ajenas al operador. Los roles de lectura y edición ordinaria se mantienen. Base: AC4/AC5, preservación de datos y permisos. No es una nueva respuesta humana; queda para revisión posterior bajo el modo automático autorizado.
- [suposición tomada / review-after] La validación de firma comprueba formato y contenido visible, incluidos transparencia y papel uniforme con margen; la persona responsable revisa que el contenido sea el trazo correcto. No se promete autenticar identidad ni certificar una firma legal, ya excluido en esta spec.
- La alerta de evidencia recurrente de AC4 se resuelve afinando estos casos observables y sus regresiones, sin eliminar la obligación de responder cada campo ni reducir controles de permisos. No se interpreta pasar una suite finita como demostración de todas las imágenes o intercalaciones posibles.
## Cost of not building it
El registro permanece incompleto y parece perder datos que sí existen.
## The cheapest alternative
Quitar manualmente el filtro y abrir la ficha desde el detalle permite verla, pero no corrige el registro incompleto ni la obligación de datos solicitada.
