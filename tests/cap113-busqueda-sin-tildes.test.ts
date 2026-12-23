// CAP-113 · La búsqueda del catálogo no distingue tildes (hallazgo H-01 de la HU-15).
// Rol: Backend (Carlos). Teoría: refactorizar con pruebas (diap. 140): fijan el cambio y lo que no debe cambiar
// (la ñ, los comodines escapados y las búsquedas con tilde que ya funcionaban).
import { beforeAll, describe, expect, it } from 'vitest'
import { nuevaBd, type Bd } from './bd'

let bd: Bd
beforeAll(async () => {
  bd = await nuevaBd()
  const { token, institucion } = await bd.organizador('org@test.pe')
  await bd.sql(`update capa.instituciones set nombre = 'Círculo Académico Túpac' where id = $1`, [institucion])
  await bd.evento(token, { nombre: 'Taller de Robótica', descripcion: 'Sensores.', lugar: 'Pabellón Perayoc' })
  await bd.evento(token, { nombre: 'Curso de datos', descripcion: 'Estadística para tesis.', lugar: 'Aula 204' })
  await bd.evento(token, { nombre: 'Diseño para niños', descripcion: 'Dibujo.', lugar: 'Aula 101', organizador_nombre: 'Asociación Lingüística' })
  await bd.evento(token, { nombre: 'Avance del 50% del plan', descripcion: 'Balance.', lugar: 'Aula 102' })
})

const buscar = async (p: Record<string, unknown>) =>
  (await bd.rpc<any[]>('catalogo_eventos', p)).map((e) => e.nombre).sort()

describe('CAP-113: buscar sin distinguir tildes', () => {
  it('sin tilde encuentra el nombre con tilde, en minúsculas o mayúsculas', async () => {
    expect(await buscar({ q: 'robotica' })).toEqual(['Taller de Robótica'])
    expect(await buscar({ q: 'ROBOTICA' })).toEqual(['Taller de Robótica'])
  })

  it('con tilde sigue encontrando lo mismo que antes', async () => {
    expect(await buscar({ q: 'robótica' })).toEqual(['Taller de Robótica'])
    expect(await buscar({ q: 'ROBÓTICA' })).toEqual(['Taller de Robótica'])
  })

  it('una tilde de más tampoco impide encontrarlo', async () => {
    expect(await buscar({ q: 'dátos' })).toEqual(['Curso de datos'])
  })

  it('también en la descripción, el organizador y la institución', async () => {
    expect(await buscar({ q: 'estadistica' })).toEqual(['Curso de datos'])
    expect(await buscar({ q: 'linguistica' })).toEqual(['Diseño para niños'])
    expect(await buscar({ q: 'academico tupac' })).toHaveLength(4)
  })

  it('en la ubicación, «pabellon» encuentra «Pabellón»', async () => {
    expect(await buscar({ ubicacion: 'pabellon' })).toEqual(['Taller de Robótica'])
  })

  it('la ñ no se confunde con la n', async () => {
    expect(await buscar({ q: 'niños' })).toEqual(['Diseño para niños'])
    expect(await buscar({ q: 'ninos' })).toEqual([])
  })

  it('% y _ se siguen buscando como texto', async () => {
    expect(await buscar({ q: '50%' })).toEqual(['Avance del 50% del plan'])
    expect(await buscar({ q: '_' })).toEqual([])
  })

  it('un tema que no existe devuelve la lista vacía', async () => {
    expect(await buscar({ q: 'astronomia' })).toEqual([])
  })
})
