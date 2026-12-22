// CAP-134 · Pruebas de aceptación de la HU-21 «Evaluaciones de conocimiento con calificaciones» (CA-01 a CA-05).
// Rol: QA (Andree). Plan, matriz y casos manuales en docs/pruebas/HU-21/PLAN_DE_PRUEBAS.md.
//
// Recorren la historia como la vive cada persona: la organizadora crea y publica la evaluación, los participantes
// confirmados la rinden y la organizadora revisa las notas. Usan la misma SQL que Supabase (PGlite, tests/bd.ts).
// Teoría: refactorizar con pruebas (diap. 140): estas pruebas fijan el comportamiento que el PO acepta.
// Los nombres, correos y preguntas son datos de ejemplo.
import { beforeAll, describe, expect, it } from 'vitest'
import { nuevaBd, type Bd } from './bd'

let bd: Bd
let carmen: string // organizadora del evento
let otraOrg: string // organizadora de otro evento
let ana: string // participante confirmada
let luis: string // participante confirmado
let pedro: string // con la inscripción pendiente de pago (evento pagado)
let visitante: string // cuenta sin inscripción
let evento: any
let pagado: any

const DIEZ = Array.from({ length: 10 }, (_, i) => ({ enunciado: `Pregunta ${i + 1} del taller`, opciones: ['A', 'B', 'C', 'D'], correcta: i % 4 }))
const correctas = DIEZ.map((p) => p.correcta)
/** Respuestas con N aciertos: las primeras N correctas y el resto equivocadas. */
const conAciertos = (n: number) => correctas.map((c, i) => (i < n ? c : (c + 1) % 4))
const enHoras = async (n: number) => new Date((await bd.ahora()).getTime() + n * 3600_000).toISOString()
const publicar = async (ev: any, extra: Record<string, unknown> = {}) => bd.rpc('guardar_evaluacion', {
  token: carmen, evento_id: ev.id, titulo: 'Evaluación final del taller', nota_minima: 14, fecha_limite: await enHoras(48),
  preguntas: DIEZ, accion: 'publicar', ...extra,
})

beforeAll(async () => {
  bd = await nuevaBd()
  carmen = (await bd.organizador('carmen@ejemplo.pe')).token
  otraOrg = (await bd.organizador('jorge@ejemplo.pe')).token
  evento = await bd.evento(carmen, { nombre: 'Taller de Git y GitHub' })
  pagado = await bd.evento(carmen, { nombre: 'Curso pagado de Python', costo: 50 })
  ana = await bd.cuenta('ana@ejemplo.pe')
  luis = await bd.cuenta('luis@ejemplo.pe')
  pedro = await bd.cuenta('pedro@ejemplo.pe')
  visitante = await bd.cuenta('visitante@ejemplo.pe')
  await bd.rpc('inscribirse', { token: ana, evento_id: evento.id })
  await bd.rpc('inscribirse', { token: luis, evento_id: evento.id })
  await bd.rpc('inscribirse', { token: pedro, evento_id: pagado.id })
  await publicar(evento)
  await publicar(pagado)
})

describe('HU-21 CA-01: el organizador crea la evaluación de su evento', () => {
  it('dado su evento, cuando publica 10 preguntas con nota mínima 14, entonces queda abierta con esos datos', async () => {
    const g = await bd.rpc('evaluacion_gestion', { token: carmen, evento_id: evento.id })
    expect(g.evaluacion).toMatchObject({ estado: 'abierta', total_preguntas: 10, nota_minima: 14 })
    expect(g.preguntas.map((p: any) => p.correcta)).toEqual(correctas)
  })

  it('dado un evento ajeno, cuando otra organizadora intenta crearla, entonces se rechaza (PROHIBIDO)', async () => {
    await expect(bd.rpc('guardar_evaluacion', {
      token: otraOrg, evento_id: evento.id, titulo: 'Intento ajeno', nota_minima: 11, fecha_limite: await enHoras(24),
      preguntas: DIEZ.slice(0, 1), accion: 'publicar',
    })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
  })

  it('dada una pregunta con 6 opciones o sin respuesta correcta, entonces se rechaza con el campo marcado', async () => {
    for (const p of [{ enunciado: 'P', opciones: ['1', '2', '3', '4', '5', '6'], correcta: 0 }, { enunciado: 'P', opciones: ['1', '2'] }]) {
      await expect(bd.rpc('guardar_evaluacion', {
        token: carmen, evento_id: pagado.id, titulo: 'Con error', nota_minima: 11, fecha_limite: await enHoras(24), preguntas: [p], accion: 'guardar',
      })).rejects.toMatchObject({ codigo: 'CAMPOS', detalle: { campos: ['preguntas'], pregunta: 1 } })
    }
  })
})

describe('HU-21 CA-02: solo un participante confirmado, una vez y antes de la fecha límite', () => {
  it('dada una cuenta sin inscripción, cuando intenta verla o rendirla, entonces se rechaza', async () => {
    await expect(bd.rpc('evaluacion_para_rendir', { token: visitante, evento_id: evento.id })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
    await expect(bd.rpc('rendir_evaluacion', { token: visitante, evento_id: evento.id, respuestas: correctas })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
  })

  it('dada una inscripción pendiente de pago, cuando intenta rendirla, entonces se rechaza', async () => {
    await expect(bd.rpc('rendir_evaluacion', { token: pedro, evento_id: pagado.id, respuestas: correctas })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
  })

  it('dada Ana confirmada, cuando la rinde dos veces, entonces la segunda falla (YA_RENDIDA)', async () => {
    await bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: conAciertos(8) })
    await expect(bd.rpc('rendir_evaluacion', { token: ana, evento_id: evento.id, respuestas: conAciertos(10) })).rejects.toMatchObject({ codigo: 'YA_RENDIDA' })
  })
})

describe('HU-21 CA-03: la nota se calcula en el servidor de 0 a 20', () => {
  it('dadas 10 preguntas y 8 aciertos, entonces la nota es 16 y con nota mínima 14 aprueba', async () => {
    const r = await bd.rpc('evaluacion_para_rendir', { token: ana, evento_id: evento.id })
    expect(r.resultado).toMatchObject({ nota: 16, aciertos: 8, total: 10, aprobado: true })
  })

  it('dada una nota mínima de 17, entonces la misma nota 16 sale desaprobada', async () => {
    const ev17 = await bd.evento(carmen, { nombre: 'Taller con nota mínima 17' })
    const maria = await bd.cuenta('maria@ejemplo.pe')
    await bd.rpc('inscribirse', { token: maria, evento_id: ev17.id })
    await publicar(ev17, { nota_minima: 17 })
    const r = await bd.rpc('rendir_evaluacion', { token: maria, evento_id: ev17.id, respuestas: conAciertos(8) })
    expect(r.resultado).toMatchObject({ nota: 16, aprobado: false })
  })

  it('dado que el navegador envía una «nota» propia, entonces el servidor la ignora y calcula la suya', async () => {
    const ev = await bd.evento(carmen, { nombre: 'Taller de prueba de nota' })
    const rosa = await bd.cuenta('rosa@ejemplo.pe')
    await bd.rpc('inscribirse', { token: rosa, evento_id: ev.id })
    await publicar(ev)
    const r = await bd.rpc('rendir_evaluacion', { token: rosa, evento_id: ev.id, respuestas: conAciertos(3), nota: 20, aprobado: true })
    expect(r.resultado).toMatchObject({ nota: 6, aprobado: false })
  })

  it('dado que pasó la fecha límite, cuando Luis intenta rendirla, entonces se rechaza (CERRADA)', async () => {
    const ev = await bd.evento(carmen, { nombre: 'Taller con plazo corto' })
    const tito = await bd.cuenta('tito@ejemplo.pe')
    await bd.rpc('inscribirse', { token: tito, evento_id: ev.id })
    await publicar(ev, { fecha_limite: await enHoras(1) })
    await bd.adelantar(61)
    await expect(bd.rpc('rendir_evaluacion', { token: tito, evento_id: ev.id, respuestas: correctas })).rejects.toMatchObject({ codigo: 'CERRADA' })
    await bd.adelantar(-61)
  })
})

describe('HU-21 CA-04: el organizador ve las calificaciones de su evento', () => {
  it('dado que Ana rindió y Luis no, entonces la lista muestra la nota de Ana y a Luis pendiente', async () => {
    const c = await bd.rpc('calificaciones_evento', { token: carmen, evento_id: evento.id })
    const porCorreo = Object.fromEntries(c.filas.map((f: any) => [f.correo, f]))
    expect(porCorreo['ana@ejemplo.pe']).toMatchObject({ nota: 16, aprobado: true })
    expect(porCorreo['luis@ejemplo.pe']).toMatchObject({ nota: null, aprobado: null })
    expect(c.resumen).toMatchObject({ participantes: 2, rendidas: 1, aprobados: 1, promedio: 16 })
  })

  it('dada otra organizadora, cuando pide esas calificaciones, entonces se rechaza', async () => {
    await expect(bd.rpc('calificaciones_evento', { token: otraOrg, evento_id: evento.id })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
  })
})

describe('HU-21 CA-05: privacidad de las notas y de las respuestas correctas', () => {
  it('dado Luis antes de rendir, entonces las preguntas le llegan sin el campo «correcta»', async () => {
    const r = await bd.rpc('evaluacion_para_rendir', { token: luis, evento_id: evento.id })
    expect(r.preguntas).toHaveLength(10)
    for (const p of r.preguntas) expect(Object.keys(p).sort()).toEqual(['enunciado', 'opciones'])
  })

  it('dado Luis, cuando pide sus evaluaciones o las calificaciones, entonces no ve la nota de Ana', async () => {
    const mias = await bd.rpc('mis_evaluaciones', { token: luis })
    expect(mias.find((m: any) => m.evento_id === evento.id).resultado).toBeNull()
    expect(JSON.stringify(mias)).not.toContain('ana@ejemplo.pe')
    await expect(bd.rpc('calificaciones_evento', { token: luis, evento_id: evento.id })).rejects.toMatchObject({ codigo: 'PROHIBIDO' })
  })

  it('dado que Ana ya rindió, entonces su resultado no trae las respuestas correctas', async () => {
    const r = await bd.rpc('evaluacion_para_rendir', { token: ana, evento_id: evento.id })
    expect(r.preguntas).toEqual([])
    expect(JSON.stringify(r)).not.toContain('correcta')
  })
})
