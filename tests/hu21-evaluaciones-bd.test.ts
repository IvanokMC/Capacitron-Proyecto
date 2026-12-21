// CAP-132 · Base de datos de las evaluaciones con calificaciones (HU-21, CA-01 a CA-05). Rol: Backend (Carlos).
// Prueban las funciones de supabase/migrations/20261219000001_evaluaciones.sql contra PGlite (la misma SQL que Supabase).
// Teoría: refactorizar con pruebas (diap. 140); encapsulación (diap. 20–24): la nota solo la calcula el servidor.
// Los nombres, correos y preguntas son datos de ejemplo.
import { beforeEach, describe, expect, it } from 'vitest'
import { nuevaBd, type Bd } from './bd'

let bd: Bd
let org: string
let ana: string
let evento: any

/** Fecha límite dentro de N horas, según el reloj de negocio. */
async function enHoras(n: number) {
  return new Date((await bd.ahora()).getTime() + n * 3600_000).toISOString()
}

/** Evaluación de ejemplo con N preguntas; la respuesta correcta de cada una es la opción 1 (la segunda). */
async function datos(n = 3, extra: Record<string, unknown> = {}) {
  return {
    token: org, evento_id: evento.id, titulo: 'Evaluación final', nota_minima: 11, fecha_limite: await enHoras(48),
    preguntas: Array.from({ length: n }, (_, i) => ({ enunciado: `Pregunta ${i + 1}`, opciones: ['A', 'B', 'C'], correcta: 1 })),
    accion: 'publicar', ...extra,
  }
}

/** Inscribe y deja confirmada a una persona (el evento de ejemplo es gratuito). */
async function confirmado(correo: string) {
  const token = await bd.cuenta(correo)
  await bd.rpc('inscribirse', { token, evento_id: evento.id })
  return token
}

beforeEach(async () => {
  bd = await nuevaBd()
  org = (await bd.organizador('org@test.pe')).token
  evento = await bd.evento(org, { nombre: 'Taller de Python' })
  ana = await confirmado('ana@test.pe')
})

describe('CAP-132 guardar_evaluacion (CA-01)', () => {
  it('el organizador la guarda como borrador y luego la publica', async () => {
    const r = await bd.rpc('guardar_evaluacion', await datos(3, { accion: 'guardar' }))
    expect(r.evaluacion).toMatchObject({ titulo: 'Evaluación final', estado: 'borrador', total_preguntas: 3 })
    expect(r.preguntas[0]).toEqual({ enunciado: 'Pregunta 1', opciones: ['A', 'B', 'C'], correcta: 1 })
    const p = await bd.rpc('guardar_evaluacion', await datos(3))
    expect(p.evaluacion.estado).toBe('abierta')
  })

  it('valida título, nota mínima, fecha, opciones y la respuesta correcta', async () => {
    const casos: [Record<string, unknown>, string][] = [
      [{ titulo: 'Ev' }, 'título'],
      [{ nota_minima: 21 }, 'nota mínima'],
      [{ fecha_limite: await enHoras(-1) }, 'futura'],
      [{ preguntas: [] }, 'al menos una pregunta'],
      [{ preguntas: [{ enunciado: 'P', opciones: ['Solo una'], correcta: 0 }] }, 'entre 2 y 5 opciones'],
      [{ preguntas: [{ enunciado: 'P', opciones: ['Sí', 'sí '], correcta: 0 }] }, 'repetidas'],
      [{ preguntas: [{ enunciado: 'P', opciones: ['A', 'B'], correcta: 2 }] }, 'opción correcta'],
    ]
    for (const [extra, texto] of casos) {
      await expect(bd.rpc('guardar_evaluacion', await datos(1, extra))).rejects.toMatchObject({ codigo: 'CAMPOS' })
      await expect(bd.rpc('guardar_evaluacion', await datos(1, extra))).rejects.toThrow(texto)
    }
  })

  it('otro organizador o un participante no pueden crearla en un evento ajeno', async () => {
    const otro = (await bd.organizador('otro@test.pe')).token
    await expect(bd.rpc('guardar_evaluacion', { ...(await datos()), token: otro })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
    await expect(bd.rpc('guardar_evaluacion', { ...(await datos()), token: ana })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
  })

  it('cuando alguien ya la rindió, no se puede modificar', async () => {
    await bd.rpc('guardar_evaluacion', await datos(2))
    await bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: [1, 1] })
    await expect(bd.rpc('guardar_evaluacion', await datos(2, { titulo: 'Otra' }))).rejects.toThrow('no se puede modificar')
  })
})

describe('CAP-132 evaluacion_para_rendir y rendir_evaluacion (CA-02, CA-03 y CA-05)', () => {
  it('CA-05: las preguntas llegan sin la respuesta correcta', async () => {
    await bd.rpc('guardar_evaluacion', await datos(3))
    const r = await bd.rpc('evaluacion_para_rendir', { token: ana, evento_id: evento.id })
    expect(r.disponible).toBe(true)
    expect(r.preguntas).toHaveLength(3)
    expect(JSON.stringify(r)).not.toContain('correcta')
  })

  it('CA-03: 2 de 3 aciertos da 13,33 y aprueba con nota mínima 11', async () => {
    await bd.rpc('guardar_evaluacion', await datos(3))
    const r = await bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: [1, 0, 1] })
    expect(r.resultado).toMatchObject({ aciertos: 2, total: 3, nota: 13.33, aprobado: true })
    expect(JSON.stringify(r)).not.toContain('correcta')
  })

  it('CA-02: solo una vez, antes de la fecha límite y con todas las respuestas', async () => {
    await bd.rpc('guardar_evaluacion', await datos(2))
    await expect(bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: [1] })).rejects.toMatchObject({ codigo: 'CAMPOS' })
    await bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: [1, 1] })
    await expect(bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: [0, 0] })).rejects.toMatchObject({ codigo: 'YA_RENDIDA' })
    const luis = await confirmado('luis@test.pe')
    await bd.adelantar(49 * 60)
    await expect(bd.rpc('rendir_evaluacion', { token: luis, evento_id: evento.id, respuestas: [1, 1] })).rejects.toMatchObject({ codigo: 'CERRADA' })
  })

  it('CA-02: quien no está inscrito no la ve ni la rinde; un borrador no está disponible', async () => {
    await bd.rpc('guardar_evaluacion', await datos(2, { accion: 'guardar' }))
    expect((await bd.rpc('evaluacion_para_rendir', { token: ana, evento_id: evento.id })).disponible).toBe(false)
    await expect(bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: [1, 1] })).rejects.toMatchObject({ codigo: 'NO_DISPONIBLE' })
    await bd.rpc('guardar_evaluacion', await datos(2))
    const extrano = await bd.cuenta('extrano@test.pe')
    await expect(bd.rpc('evaluacion_para_rendir', { token: extrano, evento_id: evento.id })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
    await expect(bd.rpc('rendir_evaluacion', { token: extrano, evento_id: evento.id, respuestas: [1, 1] })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
  })
})

describe('CAP-132 mis_evaluaciones y calificaciones_evento (CA-04 y CA-05)', () => {
  it('cada participante ve solo su nota; el organizador ve la lista completa con pendientes', async () => {
    await bd.rpc('guardar_evaluacion', await datos(2, { nota_minima: 14 }))
    const luis = await confirmado('luis@test.pe')
    await bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: [1, 1] })
    await bd.rpc('rendir_evaluacion', { token: luis, evento_id: evento.id, respuestas: [1, 0] })
    await confirmado('maria@test.pe')

    const mias = await bd.rpc('mis_evaluaciones', { token: luis })
    expect(mias).toHaveLength(1)
    expect(mias[0].resultado).toMatchObject({ nota: 10, aprobado: false })
    expect(JSON.stringify(mias)).not.toContain('ana@test.pe')

    const c = await bd.rpc('calificaciones_evento', { token: org, evento_id: evento.id })
    expect(c.resumen).toMatchObject({ participantes: 3, rendidas: 2, aprobados: 1, promedio: 15 })
    expect(c.filas.map((f: any) => [f.correo, f.nota])).toEqual([['ana@test.pe', 20], ['luis@test.pe', 10], ['maria@test.pe', null]])
    await expect(bd.rpc('calificaciones_evento', { token: ana, evento_id: evento.id })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
  })
})
