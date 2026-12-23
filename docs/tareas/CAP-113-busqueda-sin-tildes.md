# CAP-113 · HU-15 Backend: buscar sin distinguir tildes

**Responsable:** Carlos Rodrigo Rivera Solórzano (Backend y base de datos) · **Lo sube:** George (Scrum Master) · **Historia:** CAP-75 HU-15

## Problema

QA encontró en CAP-82 (hallazgo H-01) que «robotica» no encontraba «Robótica» y «pabellon» no encontraba «Pabellón».
En el celular mucha gente escribe sin tildes.

## Qué se hizo

| Archivo | Cambio |
|---|---|
| `supabase/migrations/20261223000001_busqueda_sin_tildes.sql` | `capa.sin_tildes` quita las tildes de las vocales; el patrón y las columnas de `catalogo_eventos` la usan |
| `src/lib/backend/migraciones.ts` y `tests/bd.ts` | La migración también corre en el modo local y en las pruebas |
| `tests/cap113-busqueda-sin-tildes.test.ts` | 8 pruebas nuevas |
| `tests/cap82-aceptacion-hu15.test.ts` | La prueba pendiente de H-01 queda activa |

Se busca igual en el nombre, la descripción, el organizador, la institución y la ubicación. La **ñ** no se cambia: es otra letra.

## Por qué así

- **Una sola regla (duplicación, diap. 33):** quitar tildes está en una función; nadie la repite.
- **Compatibilidad (OCP, diap. 50–63):** no cambian los parámetros ni la respuesta, así que las pantallas no se tocaron.
- **Sin sobreingeniería (diap. 135–139):** `translate()` viene en PostgreSQL; la extensión `unaccent` no existe en PGlite.

## Pruebas

`npx tsc --noEmit` y `npm test` con toda la suite (el resultado está en el pull request).
