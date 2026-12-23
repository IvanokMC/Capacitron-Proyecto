# CAP-133 · HU-21 Frontend: pantallas de evaluación y calificaciones

**Responsable:** José Ramiro Palomino Auquitayasi (Frontend) · **Historia:** CAP-128 HU-21 · **Depende de:** CAP-132 (Carlos)

## Qué se hizo

| Archivo | Qué hace | Criterio |
|---|---|---|
| `src/lib/evaluacion.ts` (nuevo) | Tipos, validación del formulario, formato de la nota (13,33), situación del participante y filas del Excel | CA-01, CA-03, CA-04 |
| `src/pages/organizador/gestion/Evaluacion.tsx` (nuevo) | Pestaña «Evaluación»: título, nota mínima, fecha límite, preguntas con la correcta marcada, Guardar borrador / Publicar; solo lectura cuando alguien ya la rindió | CA-01 |
| `src/components/TablaCalificaciones.tsx` (nuevo) | Resumen (rindieron, aprobados, desaprobados, promedio), tabla y «Descargar Excel» | CA-04 |
| `src/pages/RendirEvaluacion.tsx` (nuevo) | Ruta `/evaluaciones/:id`: una tarjeta por pregunta, contador, confirmación y resultado con Aprobado/Desaprobado | CA-02, CA-03, CA-05 |
| `src/pages/organizador/GestionEvento.tsx` | Agrega la pestaña «Evaluación» | CA-01 |
| `src/App.tsx` | Agrega la ruta `/evaluaciones/:id` dentro de `<Requiere>` | CA-02 |
| `src/pages/MisInscripciones.tsx` | Botón «Rendir evaluación» o la nota en la tarjeta del evento (pide `mis_evaluaciones`) | CA-02, CA-05 |
| `src/pages/organizador/Reportes.tsx` | Con un evento elegido, muestra sus calificaciones y el Excel | CA-04 |

## Por qué así

- **SRP (diap. 39–49):** la lógica está en `lib/evaluacion.ts` y se prueba sin React; las pantallas solo muestran.
- **OCP (diap. 50–63):** la pestaña es una opción más en la lista de `GestionEvento`; Mis inscripciones pide
  `mis_evaluaciones` aparte en vez de cambiar `mis_inscripciones`.
- **DRY (diap. 33):** `TablaCalificaciones` se usa en la pestaña y en Reportes.
- **Encapsulación (diap. 20–24):** el navegador no conoce la respuesta correcta ni calcula la nota.

## Pruebas

- `tests/hu21-evaluaciones-pantallas.test.ts`: 9 pruebas (formulario, nota, pantalla de rendir, tabla y Excel).
- Revisión en `npm run dev` con «Carmen Valdivia» y «Ana Lucía Huamán», en computadora (1280 px) y celular (390 px),
  sin errores en la consola y sin desborde horizontal. Capturas en `docs/diseno/HU-21-evaluaciones/`.
