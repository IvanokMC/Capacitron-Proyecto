// CAP-127 · Laboratorio 10: pruebas unitarias de login, registro y consulta de horarios contra la API real.
// Rol: DevOps y QA (George). Cada prueba llama a una función de la base (iniciar_sesion, registrar_usuario,
// catalogo_eventos, detalle_evento) en PGlite, sin internet, con los datos de la demo y los ejemplos de CAP-114.
// Estructura de cada caso: dado (datos de entrada), cuando (llamada a la API), entonces (assert).
// Teoría: mantenibilidad (diap. 137): la regla se prueba sin servicios externos; refactorizar con pruebas (diap. 140).
import { beforeAll, describe, expect, it } from 'vitest'
import { nuevaBd, type Bd } from './bd'

let bd: Bd
const CLAVE_DEMO = 'Capacitron2026'
const registro = (extra: Record<string, unknown> = {}) => ({
  nombres: 'Rosa', apellidos: 'Quispe', correo: 'rosa.quispe@test.pe', password: 'Clave2026x', rol: 'asistente',
  acepta_privacidad: true, celular: '987654321', ...extra,
})

beforeAll(async () => {
  bd = await nuevaBd({ demo: true })
  await bd.sql(`select capa.sembrar_ejemplos()`) // eventos próximos con fecha y hora (CAP-114)
}, 120_000)

describe('CAP-127 Login (iniciar_sesion)', () => {
  it('dado un correo y una contraseña correctos, cuando inicio sesión, entonces recibo un token y mi rol', async () => {
    const r = await bd.rpc('iniciar_sesion', { correo: 'estudiante@capacitron.demo', password: CLAVE_DEMO })
    expect(r.ok).toBe(true)
    expect(r.token).toEqual(expect.any(String))
    expect(r.usuario).toMatchObject({ correo: 'estudiante@capacitron.demo', rol: 'asistente' })
  })

  it('dado el correo en mayúsculas, cuando inicio sesión, entonces también entra', async () => {
    expect(await bd.rpc('iniciar_sesion', { correo: 'ADMIN@CAPACITRON.DEMO', password: CLAVE_DEMO })).toMatchObject({ ok: true })
  })

  it('dada una contraseña incorrecta, cuando inicio sesión, entonces no entra y me dice cuántos intentos quedan', async () => {
    const r = await bd.rpc('iniciar_sesion', { correo: 'ponente@capacitron.demo', password: 'otraClave1' })
    expect(r).toMatchObject({ ok: false, motivo: 'credenciales', intentos_restantes: 4 })
    expect(r.token).toBeUndefined()
  })

  it('dado un correo que no existe, cuando inicio sesión, entonces responde igual que con una contraseña mala (no revela cuentas)', async () => {
    expect(await bd.rpc('iniciar_sesion', { correo: 'nadie@capacitron.demo', password: CLAVE_DEMO }))
      .toMatchObject({ ok: false, motivo: 'credenciales' })
  })

  it('dada una cuenta suspendida, cuando inicio sesión con la contraseña correcta, entonces no entra y ve el motivo', async () => {
    // La demo no trae cuentas suspendidas: la administración suspende una con la función real antes de probar.
    const admin = (await bd.rpc('iniciar_sesion', { correo: 'admin@capacitron.demo', password: CLAVE_DEMO })).token
    const [{ id }] = await bd.sql<{ id: string }>(`select id from capa.usuarios where correo = 'mariela.quispe@capacitron.demo'`)
    await bd.rpc('admin_estado_usuario', { token: admin, id, estado: 'suspendida', motivo: 'Prueba del laboratorio 10' })
    expect(await bd.rpc('iniciar_sesion', { correo: 'mariela.quispe@capacitron.demo', password: CLAVE_DEMO }))
      .toMatchObject({ ok: false, motivo: 'suspendida', mensaje: expect.stringContaining('Prueba del laboratorio 10') })
  })
})

describe('CAP-127 Registro (registrar_usuario)', () => {
  it('dados datos válidos, cuando me registro, entonces la cuenta queda pendiente de confirmar y el celular normalizado', async () => {
    const r = await bd.rpc('registrar_usuario', registro({ celular: '+51 987 654 321' }))
    expect(r).toMatchObject({ ok: true, correo: 'rosa.quispe@test.pe' })
    expect(await bd.sql(`select estado, celular from capa.usuarios where correo = 'rosa.quispe@test.pe'`))
      .toEqual([{ estado: 'pendiente', celular: '987654321' }])
  })

  it('dada una cuenta recién registrada, cuando intento entrar sin confirmar el correo, entonces me pide confirmarlo', async () => {
    expect(await bd.rpc('iniciar_sesion', { correo: 'rosa.quispe@test.pe', password: 'Clave2026x' }))
      .toMatchObject({ ok: false, motivo: 'pendiente' })
  })

  it('dado un correo ya registrado, cuando me registro, entonces lo rechaza', async () => {
    await expect(bd.rpc('registrar_usuario', registro({ correo: 'Estudiante@capacitron.demo' })))
      .rejects.toMatchObject({ codigo: 'CORREO_EXISTE' })
  })

  it.each([
    ['contraseña corta', { password: 'Abc123' }, 'password'],
    ['contraseña sin números', { password: 'clavesegura' }, 'password'],
    ['celular inválido', { celular: '812345678' }, 'celular'],
    ['correo sin formato', { correo: 'rosa.test.pe' }, 'correo'],
  ])('dado un %s, cuando me registro, entonces marca ese campo', async (_caso, extra, campo) => {
    await expect(bd.rpc('registrar_usuario', registro({ correo: `otra.${campo}@test.pe`, ...extra })))
      .rejects.toMatchObject({ codigo: 'CAMPOS', detalle: { campos: [campo] } })
  })

  it('dado que no acepto la política de privacidad, cuando me registro, entonces no crea la cuenta', async () => {
    await expect(bd.rpc('registrar_usuario', registro({ correo: 'sinpolitica@test.pe', acepta_privacidad: false })))
      .rejects.toMatchObject({ codigo: 'CAMPOS', detalle: { campos: ['acepta_privacidad'] } })
    expect(await bd.sql(`select 1 from capa.usuarios where correo = 'sinpolitica@test.pe'`)).toEqual([])
  })
})

describe('CAP-127 Consulta de horarios (catalogo_eventos y detalle_evento)', () => {
  it('dado el catálogo, cuando lo consulto, entonces cada evento trae inicio y fin, y vienen ordenados por fecha', async () => {
    const cat = await bd.rpc('catalogo_eventos', {})
    expect(cat.length).toBeGreaterThan(0)
    for (const e of cat) expect(new Date(e.fecha_inicio).getTime()).toBeLessThan(new Date(e.fecha_fin).getTime())
    const inicios = cat.map((e: any) => new Date(e.fecha_inicio).getTime())
    expect(inicios).toEqual([...inicios].sort((a, b) => a - b))
  })

  it('dado un rango de fechas, cuando filtro, entonces solo veo los eventos que empiezan en ese rango', async () => {
    const cat = await bd.rpc('catalogo_eventos', {})
    const congreso = cat.find((e: any) => e.nombre === 'Congreso de Ingeniería de Software 2026')
    const dia = new Date(congreso.fecha_inicio).toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
    const r = await bd.rpc('catalogo_eventos', { desde: dia, hasta: dia })
    expect(r.map((e: any) => e.nombre)).toContain('Congreso de Ingeniería de Software 2026')
    for (const e of r) expect(new Date(e.fecha_inicio).toLocaleDateString('en-CA', { timeZone: 'America/Lima' })).toBe(dia)
  })

  it('dada una fecha final anterior a la inicial, cuando filtro, entonces el sistema lo rechaza', async () => {
    await expect(bd.rpc('catalogo_eventos', { desde: '2026-12-10', hasta: '2026-12-01' }))
      .rejects.toMatchObject({ codigo: 'CAMPOS', detalle: { campos: ['hasta'] } })
  })

  it('dados eventos ya terminados, cuando consulto, entonces solo aparecen si pido incluir los finalizados', async () => {
    const proximos = await bd.rpc('catalogo_eventos', {})
    const todos = await bd.rpc('catalogo_eventos', { incluir_pasados: true })
    expect(todos.length).toBeGreaterThan(proximos.length)
    expect(proximos.every((e: any) => new Date(e.fecha_fin).getTime() >= Date.now() - 60_000)).toBe(true)
  })

  it('dado un programa con sesiones, cuando consulto el detalle, entonces las sesiones salen ordenadas por hora', async () => {
    const carmen = (await bd.rpc('iniciar_sesion', { correo: 'coordinacion@capacitron.demo', password: CLAVE_DEMO })).token
    const [{ id, inicio }] = await bd.sql<{ id: string; inicio: string }>(
      `select id, fecha_inicio as inicio from capa.eventos where nombre = 'Congreso de Ingeniería de Software 2026'`)
    const t = (h: number) => new Date(new Date(inicio).getTime() + h * 3600_000).toISOString()
    await bd.rpc('guardar_sesion_programa', { token: carmen, evento_id: id, titulo: 'Clausura', inicio: t(3), fin: t(4), ponente_ids: [] })
    await bd.rpc('guardar_sesion_programa', { token: carmen, evento_id: id, titulo: 'Inauguración', inicio: t(0), fin: t(1), ponente_ids: [] })
    const d = await bd.rpc('detalle_evento', { id })
    expect(d.sesiones.map((s: any) => s.titulo)).toEqual(['Inauguración', 'Clausura'])
  })
})

// Trabajo extra del Laboratorio 10: más casos de login con la API real.
describe('CAP-127 Trabajo extra · login', () => {
  it('dados 5 intentos fallidos seguidos, cuando vuelvo a intentar con la contraseña correcta, entonces la cuenta está bloqueada', async () => {
    for (let i = 0; i < 5; i++) await bd.rpc('iniciar_sesion', { correo: 'valeria.condori@capacitron.demo', password: 'malaClave1' })
    expect(await bd.rpc('iniciar_sesion', { correo: 'valeria.condori@capacitron.demo', password: CLAVE_DEMO }))
      .toMatchObject({ ok: false, motivo: 'bloqueada' })
  })

  it('dado un correo con espacios alrededor, cuando inicio sesión, entonces también entra', async () => {
    expect(await bd.rpc('iniciar_sesion', { correo: '  diego.mamani@capacitron.demo ', password: CLAVE_DEMO }))
      .toMatchObject({ ok: true })
  })
})
