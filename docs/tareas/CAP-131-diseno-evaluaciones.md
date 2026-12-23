# CAP-131 · HU-21 UI/UX: diseño de crear, rendir y ver la evaluación

**Responsable:** Medaly Lozano Llacctahuaman (Diseño UI/UX) · **Historia:** CAP-128 HU-21

## Qué se hizo

Diseño de las tres pantallas de la evaluación y de sus estados, en `docs/diseno/HU-21-evaluaciones/`:

1. **Pestaña «Evaluación» del organizador:** vacía, con error, confirmación, publicada, ya rendida y en Reportes.
2. **«Rendir evaluación» del participante (celular):** aviso en Mis inscripciones, preguntas, faltan respuestas y confirmación.
3. **Resultado:** nota grande con Aprobado / Desaprobado, y la nota en la tarjeta de Mis inscripciones.

El `README.md` de la carpeta explica cada captura y las decisiones de diseño (celular primero, prevención de
errores, color con significado, contraste y privacidad visible).

## Por qué así

- **Consistencia:** solo componentes de `src/components/ui.tsx`, igual que la encuesta (HU-14) y el pago (HU-16).
- **Usabilidad (heurísticas de Nielsen):** prevención de errores con confirmación antes de publicar y de enviar;
  visibilidad del estado con «Respondidas: 3 de 4» y las insignias Publicada / Aprobado.
- **Accesibilidad:** contraste 4.5:1, opciones de al menos 48 px de alto y textos que no dependen solo del color.
