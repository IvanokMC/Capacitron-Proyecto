// CAP-133 (José) · Pestaña «Evaluación» de la gestión del evento (HU-21, CA-01 y CA-04).
// El organizador escribe las preguntas de opción múltiple, marca la correcta, fija la nota mínima y la fecha
// límite, y publica. Debajo ve las calificaciones de su evento.
// Teoría de Diseño de Software aplicada:
// · SRP (diap. 39–49): esta pantalla solo edita y muestra; las reglas están en lib/evaluacion.ts y la decisión
//   final en el servidor (guardar_evaluacion).
// · Encapsulación (diap. 20–24): la respuesta correcta solo viaja en esta pantalla, que es del organizador
//   (evaluacion_gestion); el participante nunca la recibe (CA-05).
import { useEffect, useState } from 'react'
import { Plus, Trash, X } from '@phosphor-icons/react'
import { useApp, useCarga } from '../../../lib/app'
import { ErrorApi } from '../../../lib/backend'
import { aInputLocal, desdeInputLocal, fechaHora } from '../../../lib/formato'
import {
  datosParaGuardar, MAX_OPCIONES, MAX_PREGUNTAS, MIN_OPCIONES, preguntaVacia, revisarFormulario, textoNota,
  type Calificaciones, type ErroresFormulario, type Gestion as GestionEvaluacion, type PreguntaEdicion,
} from '../../../lib/evaluacion'
import { Aviso, Boton, Campo, cx, Dialogo, Entrada, Insignia, Panel } from '../../../components/ui'
import { TablaCalificaciones } from '../../../components/TablaCalificaciones'
import { useNotas } from '../../../components/notificaciones'
import type { Gestion } from '../GestionEvento'

export function Evaluacion({ e }: { e: Gestion }) {
  const { datos: g, recargar } = useCarga<GestionEvaluacion>('evaluacion_gestion', { evento_id: e.id })
  const { datos: c, recargar: recargarNotas } = useCarga<Calificaciones>('calificaciones_evento', { evento_id: e.id })
  if (!g) return null
  const publicada = !!g.evaluacion?.publicada_en
  return (
    <div className="space-y-8">
      {g.rendidas > 0
        ? <Resumen g={g} />
        : <Editor e={e} g={g} onListo={() => { recargar(); recargarNotas() }} />}
      {publicada && c && <TablaCalificaciones c={c} nombreEvento={e.nombre} />}
    </div>
  )
}

/** Cuando alguien ya la rindió, la evaluación queda fija: se muestra sin poder editarla. */
function Resumen({ g }: { g: GestionEvaluacion }) {
  const ev = g.evaluacion!
  return (
    <Panel className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[17px] font-semibold">{ev.titulo}</h2>
        <InsigniaEstado estado={ev.estado} />
      </div>
      <p className="mt-1 text-sm text-tinta-3">
        {ev.total_preguntas} preguntas · nota mínima {textoNota(ev.nota_minima)} · cierra el {fechaHora(ev.fecha_limite)}
      </p>
      <Aviso tipo="info" className="mt-4">Ya hay participantes que la rindieron: no se puede modificar para no cambiar sus notas.</Aviso>
      <ol className="mt-4 space-y-3">
        {g.preguntas.map((p, i) => (
          <li key={i} className="text-sm">
            <p className="font-medium"><span className="num mr-1 text-tinta-3">{i + 1}.</span>{p.enunciado}</p>
            <ul className="mt-1 space-y-0.5 pl-5">
              {p.opciones.map((o, k) => (
                <li key={k} className={cx(k === p.correcta ? 'font-medium text-chilca' : 'text-tinta-2')}>{o}{k === p.correcta && ' · correcta'}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

export function InsigniaEstado({ estado }: { estado: 'borrador' | 'abierta' | 'cerrada' }) {
  if (estado === 'abierta') return <Insignia tinte="chilca">Publicada</Insignia>
  if (estado === 'cerrada') return <Insignia>Cerrada</Insignia>
  return <Insignia tinte="qolle">Borrador</Insignia>
}

function Editor({ e, g, onListo }: { e: Gestion; g: GestionEvaluacion; onListo: () => void }) {
  const { api, ahora } = useApp()
  const notas = useNotas()
  const inicial = () => ({
    titulo: g.evaluacion?.titulo ?? `Evaluación · ${e.nombre}`.slice(0, 120),
    nota_minima: g.evaluacion ? String(g.evaluacion.nota_minima) : '11',
    // Por defecto, 7 días después del fin del evento.
    fecha_limite: aInputLocal(g.evaluacion?.fecha_limite ?? new Date(new Date(e.fecha_fin).getTime() + 7 * 86400_000)),
    preguntas: g.preguntas.length ? g.preguntas : [preguntaVacia()],
  })
  const [f, setF] = useState(inicial)
  const [errores, setErrores] = useState<ErroresFormulario | null>(null)
  const [errorServidor, setErrorServidor] = useState<string | null>(null)
  const [enviando, setEnviando] = useState<'guardar' | 'publicar' | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setF(inicial()), [g])

  const publicada = !!g.evaluacion?.publicada_en
  const cambiarPregunta = (i: number, cambio: (p: PreguntaEdicion) => PreguntaEdicion) =>
    setF((x) => ({ ...x, preguntas: x.preguntas.map((p, k) => (k === i ? cambio(p) : p)) }))
  const conFecha = () => ({ ...f, fecha_limite: desdeInputLocal(f.fecha_limite) })

  function intentar(accion: 'guardar' | 'publicar') {
    const errs = revisarFormulario(conFecha(), ahora())
    setErrores(errs)
    setErrorServidor(null)
    if (errs) return
    if (accion === 'publicar' && !publicada) setConfirmar(true)
    else void enviar(accion)
  }

  async function enviar(accion: 'guardar' | 'publicar') {
    setConfirmar(false)
    setEnviando(accion)
    try {
      await api('guardar_evaluacion', datosParaGuardar(e.id, conFecha(), accion))
      notas.exito(accion === 'publicar' ? 'Evaluación publicada' : 'Evaluación guardada')
      onListo()
    } catch (err) {
      setErrorServidor(err instanceof ErrorApi ? err.message : String(err))
    } finally {
      setEnviando(null)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <Panel className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-semibold">Evaluación del evento</h2>
            {g.evaluacion && <InsigniaEstado estado={g.evaluacion.estado} />}
          </div>
          <Campo etiqueta="Título" htmlFor="ev-titulo" error={errores?.titulo}>
            <Entrada id="ev-titulo" value={f.titulo} maxLength={120} invalido={!!errores?.titulo}
              onChange={(ev) => setF((x) => ({ ...x, titulo: ev.target.value }))} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nota mínima aprobatoria (0 a 20)" htmlFor="ev-nota" error={errores?.nota_minima}>
              <Entrada id="ev-nota" type="number" inputMode="decimal" min={0} max={20} step={0.5} value={f.nota_minima} invalido={!!errores?.nota_minima}
                onChange={(ev) => setF((x) => ({ ...x, nota_minima: ev.target.value }))} />
            </Campo>
            <Campo etiqueta="Fecha límite para rendirla" htmlFor="ev-limite" error={errores?.fecha_limite}>
              <Entrada id="ev-limite" type="datetime-local" value={f.fecha_limite} invalido={!!errores?.fecha_limite}
                onChange={(ev) => setF((x) => ({ ...x, fecha_limite: ev.target.value }))} />
            </Campo>
          </div>
        </Panel>

        <ol className="space-y-4">
          {f.preguntas.map((p, i) => (
            <li key={i}>
              <TarjetaPregunta n={i + 1} p={p} error={errores?.preguntas[i] ?? null} total={f.preguntas.length}
                onCambio={(cambio) => cambiarPregunta(i, cambio)}
                onQuitar={() => setF((x) => ({ ...x, preguntas: x.preguntas.filter((_, k) => k !== i) }))} />
            </li>
          ))}
        </ol>
        <Boton icono={<Plus className="size-4" weight="bold" />} disabled={f.preguntas.length >= MAX_PREGUNTAS}
          onClick={() => setF((x) => ({ ...x, preguntas: [...x.preguntas, preguntaVacia()] }))}>
          {f.preguntas.length >= MAX_PREGUNTAS ? `Máximo ${MAX_PREGUNTAS} preguntas` : 'Agregar pregunta'}
        </Boton>
      </div>

      <div className="space-y-4">
        <Aviso tipo="info">
          Solo pueden rendirla los participantes con la inscripción confirmada, una vez y hasta la fecha límite.
          La nota se calcula sola: aciertos ÷ preguntas × 20.
        </Aviso>
        {publicada && <Aviso tipo="alerta">Ya está publicada. Puedes corregirla mientras nadie la haya rendido.</Aviso>}
        {(errores?.general || (errores && !errores.general)) && (
          <Aviso tipo="error">{errores.general ?? 'Revisa los campos marcados en rojo.'}</Aviso>
        )}
        {errorServidor && <Aviso tipo="error">{errorServidor}</Aviso>}
        {!publicada && <Boton className="w-full" cargando={enviando === 'guardar'} onClick={() => intentar('guardar')}>Guardar borrador</Boton>}
        <Boton variante="primario" className="w-full" cargando={enviando === 'publicar'} onClick={() => intentar('publicar')}>
          {publicada ? 'Guardar cambios' : 'Publicar evaluación'}
        </Boton>
      </div>

      <Dialogo abierto={confirmar} onCerrar={() => setConfirmar(false)} titulo="¿Publicar la evaluación?"
        descripcion="Los participantes confirmados verán el botón «Rendir evaluación» en Mis inscripciones."
        pie={<>
          <Boton onClick={() => setConfirmar(false)}>Todavía no</Boton>
          <Boton variante="primario" onClick={() => enviar('publicar')}>Publicar</Boton>
        </>}>
        <p className="text-sm text-tinta-2">Cuando alguien la rinda, ya no podrás cambiar las preguntas.</p>
      </Dialogo>
    </div>
  )
}

/** Una pregunta: enunciado, opciones y el círculo para marcar la correcta. */
function TarjetaPregunta({ n, p, error, total, onCambio, onQuitar }: {
  n: number; p: PreguntaEdicion; error: string | null; total: number
  onCambio: (cambio: (p: PreguntaEdicion) => PreguntaEdicion) => void; onQuitar: () => void
}) {
  return (
    <Panel className={cx('space-y-3 p-4 sm:p-5', error && 'ring-2 ring-error')}>
      <div className="flex items-start gap-2">
        <span className="num mt-2.5 w-6 shrink-0 text-right text-sm text-tinta-3">{n}.</span>
        <Entrada aria-label={`Enunciado de la pregunta ${n}`} placeholder="Escribe la pregunta" value={p.enunciado} maxLength={300}
          onChange={(ev) => onCambio((x) => ({ ...x, enunciado: ev.target.value }))} />
        <Boton variante="fantasma" aria-label={`Quitar la pregunta ${n}`} disabled={total === 1}
          icono={<Trash className="size-4" />} onClick={onQuitar} />
      </div>
      <fieldset className="min-w-0 space-y-2 pl-8">
        <legend className="sr-only">Opciones de la pregunta {n}; marca la correcta</legend>
        {p.opciones.map((o, k) => (
          <div key={k} className="flex items-center gap-2">
            <input type="radio" name={`correcta-${n}`} checked={p.correcta === k} className="size-5 shrink-0 cursor-pointer accent-chilca"
              aria-label={`Marcar la opción ${k + 1} como correcta`} onChange={() => onCambio((x) => ({ ...x, correcta: k }))} />
            <Entrada aria-label={`Opción ${k + 1} de la pregunta ${n}`} placeholder={`Opción ${k + 1}`} value={o} maxLength={150}
              onChange={(ev) => onCambio((x) => ({ ...x, opciones: x.opciones.map((y, j) => (j === k ? ev.target.value : y)) }))} />
            <Boton variante="fantasma" tamano="sm" aria-label={`Quitar la opción ${k + 1} de la pregunta ${n}`} disabled={p.opciones.length <= MIN_OPCIONES}
              icono={<X className="size-4" />}
              onClick={() => onCambio((x) => ({
                ...x, opciones: x.opciones.filter((_, j) => j !== k),
                correcta: x.correcta == null || x.correcta === k ? null : x.correcta > k ? x.correcta - 1 : x.correcta,
              }))} />
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Boton variante="fantasma" tamano="sm" icono={<Plus className="size-4" />} disabled={p.opciones.length >= MAX_OPCIONES}
            onClick={() => onCambio((x) => ({ ...x, opciones: [...x.opciones, ''] }))}>Agregar opción</Boton>
          {p.correcta != null && <span className="text-xs text-chilca">Correcta: opción {p.correcta + 1}</span>}
        </div>
      </fieldset>
      {error && <p className="pl-8 text-sm text-error">{error}</p>}
    </Panel>
  )
}
