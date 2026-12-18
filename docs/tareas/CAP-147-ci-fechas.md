# CAP-147 · CI en verde: la prueba de HU-19 usaba una fecha que ya pasó

**Responsable:** George (DevOps) · **Sprint:** CAP Sprint 3 · Entrega final

## Problema

La prueba «HU-19 CA-02» (`tests/cap106-aceptacion-hu19.test.ts`) publicaba un evento con la fecha fija
05/12/2026. Desde que esa fecha pasó, el sistema ya no deja publicar el evento (la fecha de inicio debe ser
futura), y la prueba fallaba en `main` aunque el código no había cambiado.

## Cambio

- El evento de la prueba se crea siempre **dentro de 30 días**, a las 15:00 de Lima.
- La fecha que se espera ver en la página se calcula con el mismo formato (`es-PE`, zona `America/Lima`).
- La prueba comprueba lo mismo que antes: mapa, dirección, fecha y «empieza a las 15:00 h».

Se revisaron las demás pruebas con fechas fijas de 2026: son de funciones puras o de diseño (no publican
eventos) y no dependen del día en que se ejecutan.

## Pruebas

`npx tsc --noEmit` sin errores y `npm test` con toda la suite en verde (ver el PR).
