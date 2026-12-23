// CAP-133 · Pantallas de evaluación y calificaciones (HU-21, CA-01 a CA-05). Rol: Frontend (José).
// Prueban la lógica de src/lib/evaluacion.ts y lo que muestran las pantallas con datos fijos (sin servidor).
// Teoría: refactorizar con pruebas (diap. 140); SRP (diap. 39–49): la lógica se prueba sin React.
// Los nombres, correos y preguntas son datos de ejemplo.
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  datosParaGuardar, filasExcelCalificaciones, nombreArchivo, preguntaVacia, revisarFormulario, situacionParticipante, textoNota,
  type Calificaciones, type MiEvaluacion,
} from '../src/lib/evaluacion'
// Pantallas importadas al inicio (con la suite en paralelo, un import dinámico puede pasar el tiempo límite).
import RendirEvaluacion from '../src/pages/RendirEvaluacion'
import { TablaCalificaciones } from '../src/components/TablaCalificaciones'

const sesion = vi.hoisted(() => ({ cargas: {} as Record<string, unknown> }))
vi.mock('../src/lib/app', () => ({
  useApp: () => ({ usuario: null, api: async () => ({}), ahora: () => new Date(), latir: () => {}, listo: true }),
  useCarga: (fn: string) => ({ datos: sesion.cargas[fn] ?? null, cargando: false, error: null, recargar: () => {}, setDatos: () => {} }),
}))
vi.mock('../src/components/notificaciones', () => ({ useNotas: () => ({ exito: () => {}, error: () => {} }) }))

beforeEach(() => { sesion.cargas = {} })

const AHORA = new Date('2026-12-19T12:00:00-05:00')
const formulario = (extra: Record<string, unknown> = {}) => ({
  titulo: 'Evaluación del taller', nota_minima: '11', fecha_limite: '2026-12-26T23:59:00.000Z',
  preguntas: [{ enunciado: '¿Qué es Git?', opciones: ['Un editor', 'Un control de versiones'], correcta: 1 }], ...extra,
})
const evaluacion = { id: 'v', evento_id: 'e', titulo: 'Evaluación del taller', nota_minima: 11, fecha_limite: '2026-12-26T23:59:00Z',
  publicada_en: '2026-12-19T10:00:00Z', estado: 'abierta' as const, total_preguntas: 2 }

describe('CAP-133 formulario del organizador (CA-01)', () => {
  it('un formulario completo no tiene errores y se envía recortado', () => {
    expect(revisarFormulario(formulario(), AHORA)).toBeNull()
    const d = datosParaGuardar('e', formulario({ titulo: '  Evaluación  ', nota_minima: '10,5' }), 'publicar')
    expect(d).toMatchObject({ evento_id: 'e', titulo: 'Evaluación', nota_minima: 10.5, accion: 'publicar' })
  })

  it('marca cada problema en su campo o en su pregunta', () => {
    const e = revisarFormulario(formulario({
      titulo: 'Ev', nota_minima: '25', fecha_limite: '2026-12-01T10:00:00Z',
      preguntas: [
        { enunciado: '', opciones: ['A', 'B'], correcta: 0 },
        { enunciado: 'P', opciones: ['A', ''], correcta: 0 },
        { enunciado: 'P', opciones: ['Sí', 'sí'], correcta: 0 },
        { enunciado: 'P', opciones: ['A', 'B'], correcta: null },
      ],
    }), AHORA)!
    expect(e.titulo).toBeTruthy()
    expect(e.nota_minima).toBeTruthy()
    expect(e.fecha_limite).toBe('La fecha límite debe ser futura.')
    expect(e.preguntas).toEqual(['Escribe el enunciado.', 'Completa todas las opciones o quita las vacías.', 'Hay opciones repetidas.', 'Marca la opción correcta.'])
  })

  it('una pregunta nueva empieza con dos opciones vacías y sin correcta', () => {
    expect(preguntaVacia()).toEqual({ enunciado: '', opciones: ['', ''], correcta: null })
  })
})

describe('CAP-133 nota y situación del participante (CA-03 y CA-05)', () => {
  it('la nota se muestra con dos decimales y coma', () => {
    expect(textoNota(13.333)).toBe('13,33')
    expect(textoNota(20)).toBe('20,00')
  })

  it('en Mis inscripciones: pendiente, rendida o cerrada', () => {
    const base: MiEvaluacion = { ...evaluacion, resultado: null }
    expect(situacionParticipante(base)).toBe('pendiente')
    expect(situacionParticipante({ ...base, estado: 'cerrada' })).toBe('cerrada')
    expect(situacionParticipante({ ...base, resultado: { nota: 16, aprobado: true, aciertos: 8, total: 10, rendido_en: '2026-12-20T10:00:00Z' } })).toBe('rendida')
  })

  it('la pantalla para rendir muestra las opciones y nunca la respuesta correcta', () => {
    sesion.cargas.evaluacion_para_rendir = {
      disponible: true, evento: { id: 'e', nombre: 'Taller de Git' }, evaluacion, resultado: null,
      preguntas: [{ enunciado: '¿Qué es Git?', opciones: ['Un editor', 'Un control de versiones'] }, { enunciado: '¿Qué hace commit?', opciones: ['Guarda', 'Borra'] }],
    }
    const html = renderToStaticMarkup(h(MemoryRouter, { initialEntries: ['/evaluaciones/e'] },
      h(Routes, null, h(Route, { path: '/evaluaciones/:id', element: h(RendirEvaluacion) }))))
    expect(html).toContain('¿Qué es Git?')
    expect(html).toContain('Un control de versiones')
    expect(html).toContain('Respondidas: 0 de 2')
    expect(html).toContain('Solo puedes enviarla una vez')
    expect(html).not.toContain('correcta')
  })

  it('cuando ya la rindió, muestra la nota y si aprobó', () => {
    sesion.cargas.evaluacion_para_rendir = {
      disponible: true, evento: { id: 'e', nombre: 'Taller de Git' }, evaluacion, preguntas: [],
      resultado: { nota: 10, aprobado: false, aciertos: 1, total: 2, rendido_en: '2026-12-20T10:00:00Z' },
    }
    const html = renderToStaticMarkup(h(MemoryRouter, { initialEntries: ['/evaluaciones/e'] },
      h(Routes, null, h(Route, { path: '/evaluaciones/:id', element: h(RendirEvaluacion) }))))
    expect(html).toContain('10,00')
    expect(html).toContain('Desaprobado')
    expect(html).toContain('Tu nota solo la ven tú y el organizador del evento.')
  })
})

describe('CAP-133 calificaciones del organizador (CA-04)', () => {
  const c: Calificaciones = {
    evaluacion,
    filas: [
      { nombre: 'Ana Prueba', correo: 'ana@test.pe', nota: 20, aprobado: true, aciertos: 2, total: 2, rendido_en: '2026-12-20T10:00:00Z' },
      { nombre: 'Luis Prueba', correo: 'luis@test.pe', nota: null, aprobado: null, aciertos: null, total: null, rendido_en: null },
    ],
    resumen: { participantes: 2, rendidas: 1, aprobados: 1, promedio: 20 },
  }

  it('la tabla muestra la nota, el resultado y los pendientes', () => {
    const html = renderToStaticMarkup(h(TablaCalificaciones, { c, nombreEvento: 'Taller de Git' }))
    expect(html).toContain('20,00')
    expect(html).toContain('Aprobado')
    expect(html).toContain('Pendiente')
    expect(html).toContain('1/2')
  })

  it('el Excel lleva encabezado, una fila por participante y el resumen', () => {
    const filas = filasExcelCalificaciones(c)
    expect(filas[0].map((x: any) => x.value)).toEqual(['Participante', 'Correo', 'Nota (0 a 20)', 'Aciertos', 'Preguntas', 'Resultado', 'Rendida el'])
    expect(filas[1][5]).toEqual({ value: 'Aprobado' })
    expect(filas[2][5]).toEqual({ value: 'Pendiente' })
    expect(filas.at(-1)).toEqual([{ value: 'Promedio', fontWeight: 'bold' }, { value: 20, format: '0.00' }])
    expect(nombreArchivo('Taller de Programación en Python')).toBe('taller-de-programacion-en-python')
  })
})
