# CAP-135 · HU-21 DevOps: integrar, aplicar la migración y desplegar

**Responsable:** George Ivanok Muñoz Castillo (Scrum Master · DevOps) · **Historia:** CAP-128 HU-21 · **Sprint:** CAP Sprint 3

## Qué se hizo

| Paso | Resultado |
|---|---|
| Integrar los pull requests de la HU-21 | 39 (base de datos), 40 (diseño), 42 (pantallas) y 41 (pruebas), con la CI en verde |
| Aplicar `20261219000001_evaluaciones.sql` en Supabase | 23/12/2026: 26 tablas en `capa` y 10 funciones nuevas |
| Comprobar los permisos | `anon` ejecuta las 6 funciones públicas y no puede leer ninguna tabla; sin sesión responden `NO_AUTH` |
| Desplegar | Vercel publicó `main` en https://capacitron.vercel.app |
| Documentar | README con el Sprint 3, estado en `PENDIENTES.md` y capturas en `docs/diseno/HU-21-evaluaciones/` |

## Por qué así

- **Integración continua (diap. 10 y 37):** el pull request 41 falló porque llegó antes que la base de datos; se integró primero su
  dependencia, se actualizó la rama y la CI pasó.
- **Riesgo R01 (migraciones atrasadas):** la migración se aplicó apenas se integró, para que la web no llame a funciones que no existen.

## Pruebas

`npx tsc --noEmit` sin errores y `npm test` con 637 pruebas aprobadas y 4 `todo`, en 44 archivos.

**Pendiente:** crear y rendir una evaluación en la web publicada con las cuentas de demostración.
