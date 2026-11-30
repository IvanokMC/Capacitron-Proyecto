// CAP-127 · Laboratorio 10: TDD de la validación del login y del registro (src/lib/validacionCuenta.ts).
// Rol: DevOps y QA (George). Estas pruebas se escribieron ANTES que el módulo: primero fallaron (rojo), después se
// implementó lo mínimo para que pasen (verde) y al final Cuenta.tsx pasó a usar el módulo (refactor).
// Teoría: refactorizar con pruebas (diap. 140): las pruebas fijan el comportamiento antes de mover el código;
// code smells (diap. 33): la regla de la contraseña deja de estar copiada dentro de la pantalla.
import { describe, expect, it } from 'vitest'
import { validarCelular } from '../src/lib/celular'
import {
  MENSAJES_CUENTA, correoValido, passwordValida, reglasPassword, validarIngreso, validarRegistro,
} from '../src/lib/validacionCuenta'

const formulario = (extra: Partial<Parameters<typeof validarRegistro>[0]> = {}) => ({
  nombres: 'Ana Lucía', apellidos: 'Huamán', correo: 'ana@unsaac.edu.pe', password: 'Clave2026x',
  rol: 'asistente', institucion_id: '', celular: '987654321', ...extra,
})

describe('CAP-127 TDD · login (validarIngreso)', () => {
  it('dado un correo y una contraseña escritos, cuando valido, entonces no hay errores', () => {
    expect(validarIngreso('ana@unsaac.edu.pe', 'Clave2026x')).toEqual({})
  })

  it('dado que falta el correo o la contraseña, cuando valido, entonces pide cada uno', () => {
    expect(validarIngreso('', '')).toEqual({ correo: MENSAJES_CUENTA.correoVacio, clave: MENSAJES_CUENTA.claveVacia })
    expect(validarIngreso('   ', 'x')).toEqual({ correo: MENSAJES_CUENTA.correoVacio })
  })

  it('dado un correo sin formato válido, cuando valido, entonces lo marca sin llamar al servidor', () => {
    expect(validarIngreso('ana.unsaac.edu.pe', 'Clave2026x')).toEqual({ correo: MENSAJES_CUENTA.correo })
  })
})

describe('CAP-127 TDD · contraseña (misma regla que capa.password_valida)', () => {
  it.each([
    ['Clave2026x', true],
    ['abc12345', true],
    ['Ñandú2026', true],
    ['Clave1', false], // menos de 8 caracteres
    ['12345678', false], // sin letras
    ['clavesinnumero', false], // sin números
    ['', false],
  ])('«%s» es válida: %s', (pw, esperado) => {
    expect(passwordValida(pw)).toBe(esperado)
  })

  it('informa cada regla por separado para la lista de comprobación del formulario', () => {
    expect(reglasPassword('abc')).toEqual({ largo: false, letrasNumeros: false })
    expect(reglasPassword('abcdefgh')).toEqual({ largo: true, letrasNumeros: false })
    expect(reglasPassword('abcdefg1')).toEqual({ largo: true, letrasNumeros: true })
  })
})

describe('CAP-127 TDD · registro (validarRegistro)', () => {
  it('dado un formulario completo y la política aceptada, cuando valido, entonces no hay errores', () => {
    expect(validarRegistro(formulario(), true)).toEqual({})
  })

  it('dado un formulario vacío, cuando valido, entonces marca cada campo obligatorio', () => {
    const e = validarRegistro(formulario({ nombres: '', apellidos: ' ', correo: '', password: '', celular: '' }), false)
    expect(Object.keys(e).sort()).toEqual(['acepta_privacidad', 'apellidos', 'celular', 'correo', 'nombres', 'password'])
    expect(e.password).toBe(MENSAJES_CUENTA.password)
  })

  it('dado un organizador sin institución, cuando valido, entonces pide la institución', () => {
    expect(validarRegistro(formulario({ rol: 'organizador' }), true)).toEqual({ institucion_id: MENSAJES_CUENTA.institucion })
  })

  it('dado un celular inválido, cuando valido, entonces usa el mismo mensaje que el resto del sistema (CAP-99)', () => {
    expect(validarRegistro(formulario({ celular: '812345678' }), true)).toEqual({ celular: validarCelular('812345678', true) })
  })

  it('acepta un correo con espacios alrededor, porque se recortan antes de validar', () => {
    expect(correoValido('  ana@unsaac.edu.pe ')).toBe(true)
    expect(validarRegistro(formulario({ correo: ' ana@unsaac.edu.pe ' }), true)).toEqual({})
  })
})

// Trabajo extra del Laboratorio 10: casos límite que no estaban en el ciclo TDD inicial.
describe('CAP-127 Trabajo extra · casos límite de la validación', () => {
  it('una contraseña de exactamente 8 caracteres con letras y números es válida; una de 7 no', () => {
    expect(passwordValida('abcdef12')).toBe(true)
    expect(passwordValida('abcde12')).toBe(false)
  })

  it.each(['ana@@unsaac.edu.pe', 'ana@unsaac', 'ana unsaac@edu.pe', '@unsaac.edu.pe'])('«%s» no es un correo válido', (c) => {
    expect(correoValido(c)).toBe(false)
  })

  it('la contraseña no se recorta: espacios también cuentan como algo escrito en el login', () => {
    expect(validarIngreso('ana@unsaac.edu.pe', '   ')).toEqual({})
  })

  it('un nombre con solo espacios cuenta como vacío', () => {
    expect(validarRegistro(formulario({ nombres: '    ' }), true)).toEqual({ nombres: MENSAJES_CUENTA.nombres })
  })
})
