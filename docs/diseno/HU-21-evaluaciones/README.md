# HU-21 · Diseño de la evaluación con calificaciones

**Tarea:** CAP-131 · **Responsable:** Medaly (Diseño UI/UX) · **Historia:** CAP-128 HU-21

Tres pantallas, hechas solo con los componentes de `src/components/ui.tsx` (Panel, Campo, Entrada, Boton, Aviso,
Insignia, Dialogo y Cifra) para que se vean igual que la encuesta y el pago. Las capturas son del modo local con los
datos de demostración del proyecto (nombres y correos ficticios).

## Pantalla 1 · Pestaña «Evaluación» del organizador

| Archivo | Estado | Qué muestra |
|---|---|---|
| `01_organizador_evaluacion_vacia.png` | Sin evaluación | Título sugerido, nota mínima 11 y fecha límite = fin del evento + 7 días; una pregunta vacía con 2 opciones |
| `02_organizador_error_sin_correcta.png` | Error | La pregunta sin respuesta correcta se marca en rojo con «Marca la opción correcta.» y un aviso general |
| `03_organizador_confirmar_publicar.png` | Confirmación | Diálogo «¿Publicar la evaluación?»: avisa que, cuando alguien la rinda, ya no se podrá cambiar |
| `04_organizador_publicada.png` | Publicada | Insignia verde «Publicada», botón «Guardar cambios» y la tabla de calificaciones (todos «Pendiente») |
| `11_organizador_calificaciones.png` | Ya rendida | La evaluación queda fija (solo lectura, con la correcta en verde) y la tabla muestra las notas |
| `12_reportes_calificaciones.png` | Reportes | Con un evento elegido en el filtro, aparecen sus calificaciones y «Descargar Excel» |

## Pantalla 2 · «Rendir evaluación» del participante (celular, 390 px)

| Archivo | Estado | Qué muestra |
|---|---|---|
| `05_participante_tarjeta_rendir.png` | Pendiente | En Mis inscripciones, un bloque vino claro con el título, las preguntas, el cierre y «Rendir evaluación» |
| `06_participante_rendir_celular.png` | Rindiendo | Una tarjeta por pregunta; opciones A, B, C como botones grandes (mínimo 48 px de alto); barra fija abajo con «Respondidas: 0 de 4» y «Enviar respuestas» |
| `07_participante_faltan_respuestas.png` | Error | Si falta alguna, la pregunta queda en rojo y el aviso dice cuántas faltan |
| `08_participante_confirmar_envio.png` | Confirmación | «¿Enviar tus respuestas? No podrás cambiarlas después» |

## Pantalla 3 · Resultado

| Archivo | Estado | Qué muestra |
|---|---|---|
| `09_participante_resultado_celular.png` | Resultado | Nota grande (15,00 / 20), «Aprobado» en verde o «Desaprobado» en rojo, aciertos, nota mínima y «Tu nota solo la ven tú y el organizador del evento.» |
| `10_participante_tarjeta_nota.png` | En Mis inscripciones | La tarjeta muestra la nota y la insignia Aprobado / Desaprobado |

Estados sin captura (son mensajes de texto que ya usa el sistema): **sin evaluación** («El organizador todavía no
publicó la evaluación de este evento.»), **fuera de plazo** (candado y «La evaluación cerró») y **error de conexión**
(el aviso rojo con el mensaje del servidor).

## Decisiones de diseño

- **Celular primero:** opciones de una columna, de todo el ancho y con letra (A, B, C) para que se vean como botones;
  la barra de envío queda fija abajo para no tener que bajar hasta el final.
- **Prevención de errores (Nielsen):** confirmación antes de publicar y antes de enviar, porque las dos acciones
  no se pueden deshacer cuando hay notas.
- **Color con significado:** verde (chilca) = correcto o aprobado, rojo = error o desaprobado, vino (grana) = acción
  principal. El texto siempre dice lo mismo que el color, para quien no distingue colores.
- **Contraste:** se usan los colores de texto del sistema (tinta, tinta-2, tinta-3) sobre fondo claro, que cumplen
  4.5:1; el blanco sobre grana de la opción elegida también.
- **Privacidad visible:** el resultado dice quién puede ver la nota (CA-05).
- **Sin desborde a 375–390 px:** se midió `scrollWidth` = ancho de la ventana en todas las capturas de celular.
