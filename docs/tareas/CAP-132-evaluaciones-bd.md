# CAP-132 · HU-21 Backend: tablas y funciones de evaluaciones y calificaciones

**Responsable:** Carlos Rodrigo Rivera Solórzano (Backend y base de datos) · **Historia:** CAP-128 HU-21 · **Sprint:** CAP Sprint 3 · Entrega final

## Qué se hizo

Migración `supabase/migrations/20261219000001_evaluaciones.sql`, registrada en `src/lib/backend/migraciones.ts`
(modo local) y en `tests/bd.ts` (pruebas).

### Tablas (esquema `capa`)

| Tabla | Para qué | Reglas |
|---|---|---|
| `evaluaciones` | Una evaluación por evento | título de 3 a 120 caracteres, nota mínima de 0 a 20, fecha límite, `publicada_en` |
| `preguntas` | Preguntas de opción múltiple | 2 a 5 opciones, `correcta` = posición de la opción correcta |
| `intentos` | Respuestas y nota de cada participante | `unique (evaluacion_id, usuario_id)`: un solo intento (CA-02) |

### Funciones RPC (`public.*(p jsonb)`)

| Función | Quién | Qué hace | Criterio |
|---|---|---|---|
| `guardar_evaluacion` | Organizador del evento | Crea o edita; `accion: 'publicar'` la publica. No deja editar si alguien ya la rindió | CA-01 |
| `evaluacion_gestion` | Organizador del evento | La devuelve completa, con la opción correcta, para editarla | CA-01 |
| `evaluacion_para_rendir` | Participante confirmado | Preguntas **sin** la opción correcta, o su resultado si ya la rindió | CA-02, CA-05 |
| `rendir_evaluacion` | Participante confirmado | Valida plazo e intento único y calcula la nota: aciertos / total × 20 | CA-02, CA-03 |
| `mis_evaluaciones` | Participante | Sus evaluaciones publicadas con su propia nota | CA-05 |
| `calificaciones_evento` | Organizador del evento | Todos los confirmados con su nota o «pendiente», y el resumen | CA-04 |

Códigos de error: `CAMPOS` (con `campos` y el número de `pregunta`), `PROHIBIDO`, `NO_ENCONTRADO`, `NO_DISPONIBLE`,
`YA_RENDIDA` y `CERRADA`.

## Por qué así

- **Encapsulación (diap. 20–24):** la nota nunca viene del navegador; se calcula en `rendir_evaluacion` con las
  respuestas correctas guardadas, que solo ve el organizador.
- **SRP (diap. 39–49):** una función por operación.
- **OCP (diap. 50–63):** no se modificaron `mis_inscripciones` ni los reportes del Sprint 1; las pantallas usan
  `mis_evaluaciones` y `calificaciones_evento`.
- **Privacidad (Ley N.° 29733):** cada participante solo ve su nota; la lista completa es solo del organizador.

## Pruebas

`tests/hu21-evaluaciones-bd.test.ts`: 9 pruebas (validaciones, permisos, cálculo de la nota, intento único,
fecha límite, privacidad de las respuestas y de las notas).

## En Supabase

La migración **no** se aplica desde esta rama: la aplica George (CAP-135) cuando integra el PR.
