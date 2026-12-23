// CAP-133 (José) · Lista de calificaciones de un evento (HU-21, CA-04). La usan la pestaña «Evaluación» de la
// gestión del evento y la página de Reportes.
// Teoría: reutilización y DRY (diap. 33): una sola tabla para los dos lugares; abstracción (diap. 13–16): recibe
// los datos ya cargados y no sabe de dónde vienen. Solo la ve el organizador del evento: el servidor
// (calificaciones_evento) lo exige, esta tabla no decide permisos (CA-05).
import { useState } from 'react'
import { FileXls } from '@phosphor-icons/react'
import { fechaHora } from '../lib/formato'
import { excelCalificaciones, textoNota, type Calificaciones } from '../lib/evaluacion'
import { Boton, Cifra, Insignia, Panel, Vacio } from './ui'
import { useNotas } from './notificaciones'

export function TablaCalificaciones({ c, nombreEvento }: { c: Calificaciones; nombreEvento: string }) {
  const notas = useNotas()
  const [bajando, setBajando] = useState(false)
  const r = c.resumen

  async function descargar() {
    setBajando(true)
    try {
      await excelCalificaciones(c, nombreEvento)
    } catch (err) {
      notas.error(err)
    } finally {
      setBajando(false)
    }
  }

  return (
    <section aria-labelledby="calificaciones" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="calificaciones" className="text-[17px] font-semibold">Calificaciones</h2>
        <Boton tamano="sm" icono={<FileXls className="size-[18px]" />} cargando={bajando} disabled={!c.filas.length} onClick={descargar}>
          Descargar Excel
        </Boton>
      </div>
      <Panel className="grid grid-cols-2 gap-5 p-5 sm:grid-cols-4">
        <Cifra valor={`${r.rendidas}/${r.participantes}`} etiqueta="Rindieron" />
        <Cifra valor={r.aprobados} etiqueta="Aprobados" tinte="text-chilca" />
        <Cifra valor={r.rendidas - r.aprobados} etiqueta="Desaprobados" tinte={r.rendidas - r.aprobados ? 'text-error' : undefined} />
        <Cifra valor={r.promedio != null ? textoNota(r.promedio) : '—'} etiqueta="Promedio (0 a 20)" />
      </Panel>
      {c.filas.length === 0 ? (
        <Panel><Vacio titulo="Aún no hay participantes confirmados">Cuando se confirmen las inscripciones, aparecerán aquí con su nota.</Vacio></Panel>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-linea bg-superficie">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-linea bg-fondo/60 text-left text-[13px] text-tinta-3">
              <tr>
                <th className="px-4 py-2.5 font-medium">Participante</th>
                <th className="px-4 py-2.5 text-right font-medium">Nota</th>
                <th className="px-4 py-2.5 text-right font-medium">Aciertos</th>
                <th className="px-4 py-2.5 font-medium">Resultado</th>
                <th className="px-4 py-2.5 font-medium">Rendida</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {c.filas.map((f) => (
                <tr key={f.correo}>
                  <td className="px-4 py-3"><p className="font-medium">{f.nombre}</p><p className="text-xs text-tinta-3">{f.correo}</p></td>
                  <td className="num px-4 py-3 text-right text-[15px] font-semibold">{f.nota != null ? textoNota(f.nota) : '—'}</td>
                  <td className="num px-4 py-3 text-right text-tinta-2">{f.aciertos != null ? `${f.aciertos}/${f.total}` : '—'}</td>
                  <td className="px-4 py-3">
                    {f.nota == null ? <Insignia>Pendiente</Insignia>
                      : f.aprobado ? <Insignia tinte="chilca">Aprobado</Insignia> : <Insignia tinte="error">Desaprobado</Insignia>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-tinta-2">{f.rendido_en ? fechaHora(f.rendido_en) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
