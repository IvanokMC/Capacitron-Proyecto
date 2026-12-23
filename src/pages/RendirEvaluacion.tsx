// CAP-133 (José) · Pantalla «Rendir evaluación» del participante (HU-21, CA-02, CA-03 y CA-05). Ruta /evaluaciones/:id
// (id = evento). Toma como base pages/Encuesta.tsx: una tarjeta por pregunta y opciones grandes, cómodas en celular.
// Teoría de Diseño de Software aplicada:
// · Encapsulación (diap. 20–24): esta pantalla no conoce la respuesta correcta ni calcula la nota; envía las
//   opciones elegidas y muestra lo que responde el servidor (rendir_evaluacion).
// · SRP (diap. 39–49): el resultado (ResultadoNota) es un componente aparte; Mis inscripciones muestra lo mismo.
import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { CheckCircle, Lock, XCircle } from '@phosphor-icons/react'
import { useApp, useCarga } from '../lib/app'
import { ErrorApi } from '../lib/backend'
import { fechaHora } from '../lib/formato'
import { textoNota, type ParaRendir, type Resultado } from '../lib/evaluacion'
import { Aviso, Boton, BotonEnlace, CargandoLista, cx, Dialogo, Panel, Vacio } from '../components/ui'

export default function RendirEvaluacion() {
  const { id } = useParams()
  const { api } = useApp()
  const { datos, error, cargando, recargar } = useCarga<ParaRendir>('evaluacion_para_rendir', { evento_id: id })
  const [respuestas, setRespuestas] = useState<(number | null)[]>([])
  const [faltan, setFaltan] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)

  if (cargando && !datos) return <CargandoLista filas={3} />
  if (error) return <Vacio titulo="Evaluación no disponible" accion={<BotonEnlace to="/mis-inscripciones">Mis inscripciones</BotonEnlace>}>{error.message}</Vacio>
  if (!datos) return null
  if (datos.es_organizador) return <Navigate to={`/organizador/eventos/${id}?pestana=evaluacion`} replace />
  if (!datos.disponible) return <Vacio titulo="Todavía no hay evaluación" accion={<BotonEnlace to="/mis-inscripciones">Mis inscripciones</BotonEnlace>}>{datos.mensaje}</Vacio>

  const ev = datos.evaluacion!
  const preguntas = datos.preguntas ?? []
  const respondidas = preguntas.filter((_, i) => respuestas[i] != null).length

  function revisar() {
    if (respondidas < preguntas.length) {
      setFaltan(true)
      return
    }
    setConfirmar(true)
  }

  async function enviar() {
    setConfirmar(false)
    setEnviando(true)
    setErrorEnvio(null)
    try {
      await api('rendir_evaluacion', { evento_id: id, respuestas: preguntas.map((_, i) => respuestas[i]) })
      recargar()
    } catch (err) {
      setErrorEnvio(err instanceof ErrorApi ? err.message : String(err))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="mx-auto max-w-[680px]">
      <p className="text-sm text-tinta-3">{datos.evento.nombre}</p>
      <h1 className="mt-1 text-[26px] font-semibold leading-tight">{ev.titulo}</h1>

      {datos.resultado ? (
        <ResultadoNota r={datos.resultado} notaMinima={ev.nota_minima} className="mt-6" />
      ) : ev.estado === 'cerrada' ? (
        <Panel className="mt-6 flex gap-3 p-5">
          <Lock className="size-7 shrink-0 text-tinta-3" />
          <div><p className="font-semibold">La evaluación cerró</p><p className="text-sm text-tinta-3">Se podía rendir hasta el {fechaHora(ev.fecha_limite)}.</p></div>
        </Panel>
      ) : (
        <>
          <p className="mt-3 text-sm text-tinta-3">
            {preguntas.length} preguntas · nota mínima {textoNota(ev.nota_minima)} de 20 · tienes hasta el {fechaHora(ev.fecha_limite)}.
            {' '}Solo puedes enviarla una vez.
          </p>
          <ol className="mt-6 space-y-3">
            {preguntas.map((p, i) => {
              const sinResponder = faltan && respuestas[i] == null
              return (
                <li key={i}>
                  <Panel className={cx('p-4 sm:p-5', sinResponder && 'ring-2 ring-error')}>
                    <fieldset className="min-w-0">
                      <legend className="text-[15px] font-medium">
                        <span className="num mr-1.5 text-tinta-3">{i + 1}.</span>{p.enunciado}
                      </legend>
                      <div role="radiogroup" className="mt-3 grid gap-2">
                        {p.opciones.map((o, k) => {
                          const sel = respuestas[i] === k
                          return (
                            <label key={k} className={cx('pulsable flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2.5 text-[15px] transition-colors',
                              sel ? 'border-grana bg-grana text-white' : 'border-linea-fuerte hover:border-tinta-3')}>
                              <input type="radio" name={`p${i}`} checked={sel} className="sr-only"
                                onChange={() => setRespuestas((x) => { const n = [...x]; n[i] = k; return n })} />
                              <span className={cx('num flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                                sel ? 'border-white/70' : 'border-linea-fuerte text-tinta-3')}>{String.fromCharCode(65 + k)}</span>
                              <span className="min-w-0 break-words">{o}</span>
                            </label>
                          )
                        })}
                      </div>
                    </fieldset>
                  </Panel>
                </li>
              )
            })}
          </ol>
          {faltan && respondidas < preguntas.length && (
            <Aviso tipo="error" className="mt-4">
              {preguntas.length - respondidas === 1 ? 'Te falta 1 pregunta' : `Te faltan ${preguntas.length - respondidas} preguntas`} por responder.
            </Aviso>
          )}
          {errorEnvio && <Aviso tipo="error" className="mt-4">{errorEnvio}</Aviso>}
          <div className="sticky bottom-0 mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-linea bg-fondo/95 py-3 backdrop-blur">
            <p className="num text-sm text-tinta-2" aria-live="polite">Respondidas: {respondidas} de {preguntas.length}</p>
            <Boton variante="primario" tamano="lg" cargando={enviando} onClick={revisar}>Enviar respuestas</Boton>
          </div>
          <Dialogo abierto={confirmar} onCerrar={() => setConfirmar(false)} titulo="¿Enviar tus respuestas?"
            descripcion="No podrás cambiarlas después: la evaluación se rinde una sola vez."
            pie={<>
              <Boton onClick={() => setConfirmar(false)}>Revisar otra vez</Boton>
              <Boton variante="primario" onClick={enviar}>Enviar</Boton>
            </>}>
            <p className="text-sm text-tinta-2">Respondiste las {preguntas.length} preguntas. La nota aparecerá apenas envíes.</p>
          </Dialogo>
        </>
      )}
    </div>
  )
}

/** Nota grande con Aprobado o Desaprobado (CA-03). Solo la ven el participante y el organizador (CA-05). */
export function ResultadoNota({ r, notaMinima, className }: { r: Resultado; notaMinima: number; className?: string }) {
  return (
    <Panel className={cx('estampa p-6 text-center', className)}>
      {r.aprobado
        ? <CheckCircle weight="fill" className="mx-auto size-10 text-chilca" />
        : <XCircle weight="fill" className="mx-auto size-10 text-error" />}
      <p className="num mt-3 text-[44px] font-semibold leading-none tracking-[-0.03em]">
        {textoNota(r.nota)}<span className="text-[22px] text-tinta-3"> / 20</span>
      </p>
      <p className={cx('mt-2 text-lg font-semibold', r.aprobado ? 'text-chilca' : 'text-error')}>{r.aprobado ? 'Aprobado' : 'Desaprobado'}</p>
      <p className="mt-1 text-sm text-tinta-3">
        {r.aciertos} de {r.total} respuestas correctas · nota mínima {textoNota(notaMinima)} · rendida el {fechaHora(r.rendido_en)}
      </p>
      <p className="mt-4 text-xs text-tinta-3">Tu nota solo la ven tú y el organizador del evento.</p>
    </Panel>
  )
}
