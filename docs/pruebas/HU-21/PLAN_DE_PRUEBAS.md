# HU-21 · Plan y resultado de pruebas

**Historia:** CAP-128 · HU-21 Evaluaciones de conocimiento con calificaciones · **Tarea:** CAP-134 · **Responsable:** Andree (Product Owner y QA)

> Como organizador de una capacitación, quiero crear una evaluación con preguntas y que cada participante la rinda y
> reciba su nota, para medir lo que aprendieron y decidir quién aprueba.

## 1. Alcance

| Pieza | Tarea | Qué prueban sus pruebas |
|---|---|---|
| Diseño de las pantallas | CAP-131 (Medaly) | Estados de las 3 pantallas en `docs/diseno/HU-21-evaluaciones/` (revisión visual) |
| Base de datos | CAP-132 (Carlos) | `tests/hu21-evaluaciones-bd.test.ts`: validaciones, permisos, nota, intento único, plazo y privacidad |
| Pantallas | CAP-133 (José) | `tests/hu21-evaluaciones-pantallas.test.ts`: formulario, nota, pantalla de rendir, tabla y Excel |
| Historia completa | CAP-134 (Andree) | `tests/hu21-aceptacion-evaluaciones.test.ts`: CA-01 a CA-05 de punta a punta |
| Despliegue | CAP-135 (George) | Migración aplicada en Supabase y prueba manual en https://capacitron.vercel.app |

## 2. Entorno

- **Automáticas:** `npx vitest run`. La base es PGlite con las mismas migraciones que Supabase; el reloj de negocio
  se adelanta para probar la fecha límite. Nombres, correos y preguntas son datos de ejemplo.
- **Manuales:** `npm run dev` (modo local) con «Carmen Valdivia» (organizadora) y «Ana Lucía Huamán» (participante),
  en computadora y en un celular; y después en el sistema desplegado, cuando George aplique la migración.

## 3. Matriz de trazabilidad

| Criterio | CAP-134 (aceptación) | También lo prueban | Resultado |
|---|---|---|---|
| **CA-01** El organizador crea la evaluación (2 a 5 opciones, una correcta, nota mínima 0–20, fecha límite) | 3 pruebas | CAP-132, CAP-133 | Cumple |
| **CA-02** Solo un participante confirmado, una vez y antes de la fecha límite | 3 pruebas (+1 en CA-03) | CAP-132 | Cumple |
| **CA-03** Nota calculada en el servidor (0 a 20) con Aprobado o Desaprobado | 4 pruebas | CAP-132, CAP-133 | Cumple |
| **CA-04** El organizador ve la lista de calificaciones y la descarga en Excel | 2 pruebas | CAP-132, CAP-133 (Excel) | Cumple |
| **CA-05** Cada participante ve solo su nota; las respuestas correctas no llegan al navegador | 3 pruebas | CAP-132, CAP-133 | Cumple |

**Resultado automático:** 15 pruebas de aceptación aprobadas. La salida completa está en `pruebas.txt`.

## 4. Casos de prueba automáticos (CAP-134)

| ID | Criterio | Dado / cuando / entonces |
|---|---|---|
| A-01 | CA-01 | Su evento → publica 10 preguntas con nota mínima 14 → queda «abierta» con esos datos |
| A-02 | CA-01 | Evento ajeno → otra organizadora intenta crearla → PROHIBIDO |
| A-03 | CA-01 | Pregunta con 6 opciones o sin correcta → CAMPOS con la pregunta marcada |
| A-04 | CA-02 | Cuenta sin inscripción → verla o rendirla → PROHIBIDO |
| A-05 | CA-02 | Inscripción pendiente de pago → rendirla → PROHIBIDO |
| A-06 | CA-02 | Ana la rinde dos veces → la segunda da YA_RENDIDA |
| A-07 | CA-03 | 10 preguntas, 8 aciertos → nota 16, aprueba con mínima 14 |
| A-08 | CA-03 | Nota mínima 17 → la misma nota 16 sale desaprobada |
| A-09 | CA-03 | El navegador manda `nota: 20` → el servidor la ignora y calcula 6 |
| A-10 | CA-02/CA-03 | Pasó la fecha límite → CERRADA |
| A-11 | CA-04 | Ana rindió y Luis no → la lista tiene la nota de Ana y a Luis «pendiente» |
| A-12 | CA-04 | Otra organizadora pide las notas → PROHIBIDO |
| A-13 | CA-05 | Luis antes de rendir → las preguntas solo traen `enunciado` y `opciones` |
| A-14 | CA-05 | Luis pide sus evaluaciones o las calificaciones → no ve la nota de Ana |
| A-15 | CA-05 | Ana ya rindió → su resultado no trae las respuestas correctas |

## 5. Casos manuales (los ejecuta Andree)

| ID | Pasos | Esperado | Estado |
|---|---|---|---|
| M-01 | Carmen → Gestión del evento → Evaluación: llena 4 preguntas y deja una sin marcar la correcta → Publicar | La pregunta queda en rojo con «Marca la opción correcta.» | Pendiente |
| M-02 | Marca la correcta → Publicar → confirma | Aviso «Evaluación publicada» y la tabla de calificaciones con todos «Pendiente» | Pendiente |
| M-03 | Ana (celular, 390 px) → Mis inscripciones | La tarjeta muestra «Rendir evaluación» | Pendiente |
| M-04 | Responde 3 de 4 y pulsa Enviar | «Te falta 1 pregunta por responder.» y la pregunta en rojo | Pendiente |
| M-05 | Responde todas → Enviar → confirma | Nota grande con Aprobado o Desaprobado | Pendiente |
| M-06 | Vuelve a abrir /evaluaciones/<evento> | Muestra la nota; no deja rendir otra vez | Pendiente |
| M-07 | Carmen → Reportes → elige el evento → Descargar Excel | El Excel tiene una fila por participante y el resumen | Pendiente |
| M-08 | En el sistema desplegado (después de CAP-135), repetir M-02 a M-07 | Igual que en local | Pendiente |

Las capturas de referencia de cada estado están en `docs/diseno/HU-21-evaluaciones/`.

## 6. Hallazgos

Ninguno abierto al preparar las pruebas. Si aparece uno en los casos manuales, anotarlo aquí como H-01, H-02… con
pasos, resultado esperado y obtenido.

## 7. Decisión de aceptación (PO)

| Criterio | ¿Acepta? | Observación |
|---|---|---|
| CA-01 a CA-05 | Pendiente de Andree | Aceptar en Jira (CAP-128 → Finalizado) solo si M-01 a M-08 pasan |
