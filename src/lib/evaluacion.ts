// CAP-133 (José) · Lógica de las pantallas de evaluación (HU-21), separada de React para poder probarla.
// Teoría de Diseño de Software aplicada:
// · SRP (diap. 39–49): aquí van los tipos, la validación del formulario, el formato de la nota y las filas del
//   Excel; las pantallas (Evaluacion.tsx, RendirEvaluacion.tsx, TablaCalificaciones.tsx) solo muestran.
// · Code smells / duplicación (diap. 33): las reglas del formulario repiten las del servidor
//   (20261219000001_evaluaciones.sql) solo para avisar antes de enviar; el servidor sigue siendo quien decide.

/** Estado de una evaluación, tal como lo calcula el servidor (capa.estado_evaluacion). */
export type EstadoEvaluacion = 'borrador' | 'abierta' | 'cerrada'

export interface Evaluacion {
  id: string
  evento_id: string
  titulo: string
  nota_minima: number
  fecha_limite: string
  publicada_en: string | null
  estado: EstadoEvaluacion
  total_preguntas: number
}

/** Pregunta en el formulario del organizador; `correcta` es null hasta que marca una opción. */
export interface PreguntaEdicion {
  enunciado: string
  opciones: string[]
  correcta: number | null
}

/** Pregunta tal como la recibe el participante: sin la respuesta correcta (CA-05). */
export interface PreguntaParaRendir {
  enunciado: string
  opciones: string[]
}

/** Resultado de un intento (capa.intento_json). */
export interface Resultado {
  nota: number
  aprobado: boolean
  aciertos: number
  total: number
  rendido_en: string
}

/** Respuesta de evaluacion_gestion. */
export interface Gestion {
  configurada: boolean
  evaluacion: Evaluacion | null
  preguntas: PreguntaEdicion[]
  rendidas: number
}

/** Respuesta de evaluacion_para_rendir. */
export interface ParaRendir {
  es_organizador?: boolean
  disponible?: boolean
  mensaje?: string
  evento: { id: string; nombre: string }
  evaluacion?: Evaluacion
  resultado?: Resultado | null
  preguntas?: PreguntaParaRendir[]
}

/** Elemento de mis_evaluaciones. */
export type MiEvaluacion = Evaluacion & { resultado: Resultado | null }

/** Respuesta de calificaciones_evento (CA-04). */
export interface Calificaciones {
  evaluacion: Evaluacion | null
  filas: { nombre: string; correo: string; nota: number | null; aprobado: boolean | null; aciertos: number | null; total: number | null; rendido_en: string | null }[]
  resumen: { participantes: number; rendidas: number; aprobados: number; promedio: number | null }
}

export const MAX_PREGUNTAS = 30
export const MIN_OPCIONES = 2
export const MAX_OPCIONES = 5

export const preguntaVacia = (): PreguntaEdicion => ({ enunciado: '', opciones: ['', ''], correcta: null })

/** Nota con dos decimales y coma decimal, como se escribe en Perú: 13,33. */
export const textoNota = (n: number) => Number(n).toFixed(2).replace('.', ',')

export interface ErroresFormulario {
  titulo?: string
  nota_minima?: string
  fecha_limite?: string
  general?: string
  /** Mensaje por pregunta, en la misma posición que la lista. */
  preguntas: (string | null)[]
}

/**
 * Revisa el formulario antes de enviarlo (CA-01). Devuelve null si está bien.
 * `ahora` se recibe como parámetro para que la prueba no dependa del reloj.
 */
export function revisarFormulario(f: { titulo: string; nota_minima: string; fecha_limite: string; preguntas: PreguntaEdicion[] }, ahora: Date): ErroresFormulario | null {
  const e: ErroresFormulario = { preguntas: f.preguntas.map(() => null) }
  const titulo = f.titulo.trim()
  if (titulo.length < 3 || titulo.length > 120) e.titulo = 'Escribe un título de 3 a 120 caracteres.'
  const nota = Number(f.nota_minima.replace(',', '.'))
  if (f.nota_minima.trim() === '' || !Number.isFinite(nota) || nota < 0 || nota > 20) e.nota_minima = 'La nota mínima va de 0 a 20.'
  if (!f.fecha_limite) e.fecha_limite = 'Indica la fecha límite.'
  else if (new Date(f.fecha_limite).getTime() <= ahora.getTime()) e.fecha_limite = 'La fecha límite debe ser futura.'
  if (f.preguntas.length === 0) e.general = 'Agrega al menos una pregunta.'
  if (f.preguntas.length > MAX_PREGUNTAS) e.general = `Como máximo ${MAX_PREGUNTAS} preguntas.`
  f.preguntas.forEach((p, i) => {
    const ops = p.opciones.map((o) => o.trim())
    if (!p.enunciado.trim()) e.preguntas[i] = 'Escribe el enunciado.'
    else if (ops.length < MIN_OPCIONES || ops.length > MAX_OPCIONES) e.preguntas[i] = `Deja entre ${MIN_OPCIONES} y ${MAX_OPCIONES} opciones.`
    else if (ops.some((o) => !o)) e.preguntas[i] = 'Completa todas las opciones o quita las vacías.'
    else if (new Set(ops.map((o) => o.toLowerCase())).size !== ops.length) e.preguntas[i] = 'Hay opciones repetidas.'
    else if (p.correcta == null || p.correcta >= ops.length) e.preguntas[i] = 'Marca la opción correcta.'
  })
  const hay = e.titulo || e.nota_minima || e.fecha_limite || e.general || e.preguntas.some(Boolean)
  return hay ? e : null
}

/** Datos para guardar_evaluacion, con los textos recortados. */
export function datosParaGuardar(eventoId: string, f: { titulo: string; nota_minima: string; fecha_limite: string; preguntas: PreguntaEdicion[] }, accion: 'guardar' | 'publicar') {
  return {
    evento_id: eventoId,
    titulo: f.titulo.trim(),
    nota_minima: Number(f.nota_minima.replace(',', '.')),
    fecha_limite: f.fecha_limite,
    preguntas: f.preguntas.map((p) => ({ enunciado: p.enunciado.trim(), opciones: p.opciones.map((o) => o.trim()), correcta: p.correcta })),
    accion,
  }
}

/** Qué ve el participante en la tarjeta de su inscripción (Mis inscripciones). */
export function situacionParticipante(ev: MiEvaluacion): 'rendida' | 'pendiente' | 'cerrada' {
  if (ev.resultado) return 'rendida'
  return ev.estado === 'abierta' ? 'pendiente' : 'cerrada'
}

/** Filas del Excel de calificaciones (CA-04): encabezado, una fila por participante y el resumen. */
export function filasExcelCalificaciones(c: Calificaciones) {
  const negrita = (value: string) => ({ value, fontWeight: 'bold' as const })
  const encabezado = ['Participante', 'Correo', 'Nota (0 a 20)', 'Aciertos', 'Preguntas', 'Resultado', 'Rendida el'].map(negrita)
  const filas = c.filas.map((f) => [
    { value: f.nombre }, { value: f.correo },
    f.nota != null ? { value: Number(f.nota), format: '0.00' } : null,
    f.aciertos != null ? { value: f.aciertos } : null,
    f.total != null ? { value: f.total } : null,
    { value: f.nota == null ? 'Pendiente' : f.aprobado ? 'Aprobado' : 'Desaprobado' },
    f.rendido_en ? { value: new Date(f.rendido_en), type: Date, format: 'dd/mm/yyyy hh:mm' } : null,
  ])
  const resumen = [
    [negrita('Nota mínima'), c.evaluacion ? { value: Number(c.evaluacion.nota_minima), format: '0.00' } : null],
    [negrita('Rindieron'), { value: c.resumen.rendidas }],
    [negrita('Aprobados'), { value: c.resumen.aprobados }],
    [negrita('Promedio'), c.resumen.promedio != null ? { value: Number(c.resumen.promedio), format: '0.00' } : null],
  ]
  return [encabezado, ...filas, [], ...resumen]
}

/** Nombre de archivo sin tildes ni espacios: «Taller de Programación» → «taller-de-programacion». */
export const nombreArchivo = (texto: string) => texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)

/** Descarga el Excel de calificaciones de un evento (usa write-excel-file, como Reportes). */
export async function excelCalificaciones(c: Calificaciones, nombreEvento: string) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const archivo = `calificaciones-${nombreArchivo(nombreEvento)}.xlsx`
  await writeXlsxFile(filasExcelCalificaciones(c) as any, {
    sheet: 'Calificaciones',
    columns: [{ width: 36 }, { width: 32 }, { width: 14 }, { width: 10 }, { width: 11 }, { width: 14 }, { width: 18 }],
  }).toFile(archivo)
}
