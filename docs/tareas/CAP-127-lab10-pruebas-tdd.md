# CAP-127 · Laboratorio 10: pruebas unitarias y TDD (login, registro y consulta de horarios)

**Documentación de la tarea** · Rol: DevOps y QA (George, IvanokMC) · Sprint 2 · Laboratorio 10 de Ingeniería de Software

**Tarea:** implementar pruebas unitarias con TDD para el login, el registro y la consulta de horarios, ejecutarlas e interpretar los resultados. La guía menciona JUnit o Pytest; CAPACITRON está en TypeScript, así que se usa **Vitest**, que cumple el mismo papel.

## Qué se entrega

1. **Ciclo TDD sobre la validación de la cuenta** (`src/lib/validacionCuenta.ts`):
   - **Rojo:** primero se escribió `tests/cap127-tdd-validacion-cuenta.test.ts` sin el módulo. Falló porque el módulo no existía; después, con un esqueleto vacío, fallaron 10 pruebas y pasaron 6.
   - **Verde:** se implementó lo mínimo para que pasen las 16.
   - **Refactor:** `src/pages/Cuenta.tsx` dejó de tener la regla de la contraseña y la validación del registro copiadas dentro de la pantalla y pasó a usar el módulo. El login ahora avisa en el navegador si falta el correo o la contraseña, o si el correo no tiene formato, sin llamar al servidor.
2. **Pruebas contra la API real** (`tests/cap127-login-registro-horarios.test.ts`), en PGlite, sin internet:
   - **Login:** datos correctos, correo en mayúsculas, contraseña incorrecta (cuántos intentos quedan), correo inexistente (misma respuesta, no revela cuentas), cuenta suspendida.
   - **Registro:** datos válidos con el celular normalizado, cuenta pendiente de confirmar, correo duplicado, contraseña corta o sin números, celular y correo inválidos, privacidad no aceptada.
   - **Consulta de horarios:** inicio antes que el fin y orden por fecha, filtro por día, rango invertido rechazado, eventos finalizados solo si se piden, sesiones del programa ordenadas por hora.
3. **Trabajo extra:** casos límite (8 caracteres exactos, correos mal formados, contraseña con espacios, nombre con solo espacios), bloqueo tras 5 intentos fallidos y correo con espacios alrededor.

**No cambia** la base de datos ni las migraciones: la API sigue siendo la que decide; la validación del navegador solo avisa antes.

## Archivos

| Archivo | Cambio |
|---|---|
| `src/lib/validacionCuenta.ts` | Nuevo: validación del login y del registro, escrita con TDD |
| `src/pages/Cuenta.tsx` | Modificado: Registro e Ingresar usan el módulo; el login muestra errores por campo |
| `tests/cap127-tdd-validacion-cuenta.test.ts` | Nuevo: 23 pruebas (16 del ciclo TDD y 7 del trabajo extra) |
| `tests/cap127-login-registro-horarios.test.ts` | Nuevo: 20 pruebas contra la API (18 de login, registro y horarios, y 2 del trabajo extra) |
| `docs/tareas/CAP-127-lab10-pruebas-tdd.md` | Nuevo: esta documentación |

## Teoría de Diseño de Software aplicada (diapositivas del curso)

| Principio | Dónde se aplica |
|---|---|
| **SRP** (diap. 39–49) | `validacionCuenta.ts` solo decide qué falta o qué está mal; la pantalla solo muestra los mensajes. Por eso se prueba sin dibujar el formulario. |
| **Code smells: duplicación** (diap. 33) | La regla de la contraseña estaba dentro de la pantalla; ahora vive en un solo módulo y es la misma que `capa.password_valida`. |
| **Mantenibilidad** (diap. 137) | Las pruebas de la API corren en PGlite, sin Supabase ni internet, en segundos. |
| **Refactorizar con pruebas** (diap. 140) | Las pruebas fijaron el comportamiento antes de sacar la lógica de `Cuenta.tsx`; la suite completa siguió en verde después. |
| **Evitar sobreingeniería** (diap. 135–139) | Funciones puras y un objeto de mensajes; no se agregó una librería de formularios. |

## Resultado de las pruebas

- Pruebas del Laboratorio 10: **43 aprobadas** (23 + 20).
- Suite completa: **41 archivos, 604 aprobadas, 4 pendientes (todo)**. `tsc --noEmit` sin errores.
- Interpretación de un fallo real: la prueba de la cuenta suspendida falló al principio porque la demo no trae cuentas suspendidas. No era un error del sistema sino de la prueba; ahora la administración suspende la cuenta con `admin_estado_usuario` antes de probar.
- Prueba manual: en `/ingresar`, pulsar «Ingresar» con los campos vacíos muestra «Escribe tu correo.» y «Escribe tu contraseña.» sin llamar al servidor.
