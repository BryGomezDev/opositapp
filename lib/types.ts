export type ArticuloTexto = {
  num: number
  titulo: string
  capitulo: string | null
  seccion: string | null
  texto: string
}

export type Disposicion = {
  nombre: string
  texto: string
}

export type Opciones = Record<"A" | "B" | "C" | "D", string>

export type Pregunta = {
  id: string
  pregunta: string
  opciones: Opciones
  correcta: "A" | "B" | "C" | "D"
  explicacion: string
}

export type Articulo = {
  num: number
  titulo: string
  texto: string
  preguntas: Pregunta[]
}

export type Norma = {
  slug: string
  seccion: number
  titulo: string
  resumen: string
  mnemonico: string
}

export type PreguntaExamen = {
  num: number
  pregunta: string
  opciones: Opciones
  correcta: "A" | "B" | "C" | "D"
  supuesto?: "I" | "II"
}

export type Cuestionario = {
  id: string
  convocatoria: string
  modelo: "A" | "B"
  fecha: string
  supuestos: Record<"I" | "II", string>
  preguntas: PreguntaExamen[]
}

export type SimulacroResultado = {
  fecha: string
  aciertos: number
  total: number
}

export type Progress = {
  constitucion: {
    respondidas: Record<string, "A" | "B" | "C" | "D">
    falladas: string[]
  }
  temario: {
    estudiadas: string[]
  }
  simulacros: {
    resultados: Record<string, SimulacroResultado>
  }
}
