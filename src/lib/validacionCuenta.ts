// Validación del login y del registro en el navegador (CAP-127 · George, DevOps y QA · Laboratorio 10).
// Se escribió con TDD: primero tests/cap127-tdd-validacion-cuenta.test.ts (rojo), después este módulo (verde) y al
// final Cuenta.tsx pasó a usarlo (refactor).
//
// Teoría de Diseño de Software:
// · SRP (diap. 39–49): este módulo solo decide qué falta o qué está mal; la pantalla solo muestra los mensajes.
//   Por eso se prueba sin dibujar el formulario.
// · Code smells / duplicación (diap. 33): la regla de la contraseña es la misma que capa.password_valida (SQL).
//   Aquí se repite solo para avisar antes de enviar; la API sigue siendo la que manda.
// · Refactorizar con pruebas (diap. 140): las pruebas fijaron el comportamiento antes de sacar la lógica de la pantalla.
import { validarCelular } from './celular'

export const MENSAJES_CUENTA = {
  correoVacio: 'Escribe tu correo.',
  claveVacia: 'Escribe tu contraseña.',
  correo: 'Ingresa un correo válido, por ejemplo nombre@universidad.edu.pe.',
  password: 'Usa al menos 8 caracteres y combina letras y números.',
  institucion: 'Elige la institución que organiza tus eventos.',
  nombres: 'Escribe tus nombres.',
  apellidos: 'Escribe tus apellidos.',
  privacidad: 'Necesitamos tu aceptación para crear la cuenta.',
}

/** Mismo patrón que la API (registrar_usuario y contactar_organizador). */
export const correoValido = (c: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.trim())

/** Cada parte de la regla, para la lista de comprobación que ve la persona mientras escribe. */
export function reglasPassword(pw: string) {
  return { largo: pw.length >= 8, letrasNumeros: /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(pw) && /\d/.test(pw) }
}

/** Igual que capa.password_valida: al menos 8 caracteres, con letras y números. */
export function passwordValida(pw: string) {
  const r = reglasPassword(pw)
  return r.largo && r.letrasNumeros
}

/** Login: solo revisa que los datos estén escritos y que el correo tenga forma de correo. */
export function validarIngreso(correo: string, clave: string): Record<string, string> {
  const e: Record<string, string> = {}
  if (!correo.trim()) e.correo = MENSAJES_CUENTA.correoVacio
  else if (!correoValido(correo)) e.correo = MENSAJES_CUENTA.correo
  if (!clave) e.clave = MENSAJES_CUENTA.claveVacia
  return e
}

export interface DatosRegistro {
  nombres: string; apellidos: string; correo: string; password: string; rol: string; institucion_id: string; celular: string
}

/** Registro: las mismas reglas que registrar_usuario, con un mensaje por campo. */
export function validarRegistro(f: DatosRegistro, acepta: boolean): Record<string, string> {
  const e: Record<string, string> = {}
  if (!f.nombres.trim()) e.nombres = MENSAJES_CUENTA.nombres
  if (!f.apellidos.trim()) e.apellidos = MENSAJES_CUENTA.apellidos
  if (!correoValido(f.correo)) e.correo = MENSAJES_CUENTA.correo
  // CAP-100: HU-18 CA-01, celular obligatorio en las cuentas nuevas, con la misma regla que la API.
  const errCelular = validarCelular(f.celular, true)
  if (errCelular) e.celular = errCelular
  if (!passwordValida(f.password)) e.password = MENSAJES_CUENTA.password
  if (f.rol === 'organizador' && !f.institucion_id) e.institucion_id = MENSAJES_CUENTA.institucion
  if (!acepta) e.acepta_privacidad = MENSAJES_CUENTA.privacidad
  return e
}
