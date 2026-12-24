# Revisión ciega R3 · Seguridad y privacidad

**APPROVE WITH NITS** para `11666864ffb40209af41153079e844610f456d1d`, sobre `1a9e16a196017f8310741357f25478645d2a2387`.

La revisión cubre el delta y los puntos inmediatos de entrada, autorización y salida. El diff entregado coincide con Git y `git diff --check` pasó. Leí el comando de comprobación y confirmé que las pruebas pertinentes preparan expedientes ficticios y PostgreSQL temporal local. El alcance fue estático. La suite, la vista previa y los permisos en la nube quedan fuera de esta verificación.

## Lista examinada

- **AC1 y AC6. Identidad, permiso de exportar y límites por sucursal.** Tracé `api.ts:48,52`, `intakes.ts:5–22` e `intake-export.ts:96–112`. La autorización usa los IDs originales antes de leer el nombre. En `intake-output.ts:54`, el nombre se compacta para el encabezado. El test HTTP cubre sesión ausente en ambos formatos. `tests/intake-export.test.mjs:89–104` cubre motivos confidenciales, ramas ajenas y permiso revocado. `tests/integration.test.mjs:219–225` comprueba el identificador solicitado y el contenido distintivo de la primera sucursal.
- **AC2, AC3 y AC5. Nombre de sucursal como dato de presentación.** Seguí el valor actualizado de `intake-output.ts:54` hacia el encabezado HTML con `escape(model.branch)` y el PDF con `drawText`. Las consultas por ID usan parámetros. El nombre no interviene en nombres de archivos, cabeceras ni rutas. `tests/intake-export.test.mjs:144–155` cubre separadores Unicode, ambos formatos y el nombre original en PostgreSQL.
- **AC2 y AC6. Campos y motivos confidenciales, caché y auditoría.** El acceso a `intake_confidential` depende del permiso específico por sucursal en `intakes.ts:15–22`. El modelo solo incorpora el grupo si cumple la condición de `intake-output.ts:48`. El código de salida conserva los metadatos de auditoría de `intake-export.ts:118` y la respuesta privada sin caché de las líneas 13 y 119. Los nuevos marcadores de excepciones son ficticios y prueban su asociación a los campos generales correspondientes.
- **AC7. Escrituras fuera de la aplicación.** El archivo nuevo de evidencia toma sus bytes del expediente ficticio sembrado en `tests/intake-export.test.mjs:49–64`. `CLAMOR_INTAKE_ARTIFACTS` habilita su escritura. La ruta fija de la línea 156 admite una sobrescritura local cuando la ruta ya apunta a otro archivo. Impacto acotado a la prueba optativa.
- **AC6 y AC7. Secretos y datos reales en líneas añadidas.** Cotejé las 222 líneas añadidas con patrones de credenciales, claves privadas y el identificador de referencia del contrato. Sin coincidencias. La revisión del camino de datos se limitó a las líneas modificadas y sus consumidores inmediatos.

```json findings
[
  {
    "severity": "nit",
    "file": "tests/intake-export.test.mjs",
    "line": 156,
    "claim": "El PDF ficticio opcional se escribe en una ruta compartida fija que admite sobrescritura mediante un enlace simbólico preexistente.",
    "failure_scenario": "Con CLAMOR_INTAKE_ARTIFACTS habilitado y la ruta de salida enlazada a otro archivo que el proceso puede escribir, la prueba sustituye el contenido de ese archivo por el PDF ficticio.",
    "evidence": "if(process.env.CLAMOR_INTAKE_ARTIFACTS&&separator==='\\u2028')await writeFile('/private/tmp/clamor-ficha-header.pdf',bytes);",
    "class": "Escritura de artefacto temporal en ruta predecible",
    "lens": "security",
    "criterion": "AC7"
  }
]
```
