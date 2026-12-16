"use client"

import { useState } from "react"
import { updateProgress } from "@/lib/progress"
import type { Cuestionario } from "@/lib/types"

type Props = { cuestionario: Cuestionario }

export default function SimulacroPractice({ cuestionario }: Props) {
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [submitted, setSubmitted] = useState(false)

  const setAnswer = (num: number, opt: string) => {
    if (submitted) return
    setAnswers(a => ({ ...a, [num]: opt }))
  }

  const handleSubmit = () => {
    setSubmitted(true)
    const aciertos = cuestionario.preguntas.filter(q => answers[q.num] === q.correcta).length
    updateProgress(p => ({
      ...p,
      simulacros: {
        resultados: {
          ...p.simulacros.resultados,
          [cuestionario.id]: {
            fecha: new Date().toISOString().slice(0, 10),
            aciertos,
            total: cuestionario.preguntas.length,
          },
        },
      },
    }))
  }

  if (submitted) {
    const aciertos = cuestionario.preguntas.filter(q => answers[q.num] === q.correcta).length
    const total = cuestionario.preguntas.length
    const nota = Math.round((aciertos / total) * 10 * 10) / 10
    const falladas = cuestionario.preguntas.filter(q => answers[q.num] !== q.correcta)

    return (
      <div>
        <div className="text-center py-8 mb-8 border-b">
          <div className={`text-6xl font-bold mb-2 ${nota >= 5 ? "text-green-600" : "text-red-500"}`}>{nota}/10</div>
          <p className="text-gray-500">{aciertos} de {total} respuestas correctas</p>
        </div>
        <h2 className="font-semibold mb-4">Preguntas falladas ({falladas.length})</h2>
        <div className="space-y-6">
          {falladas.map(q => (
            <div key={q.num} className="p-4 bg-red-50 rounded-xl border border-red-200">
              <p className="font-medium mb-2">{q.num}. {q.pregunta}</p>
              <p className="text-sm text-red-600">Tu respuesta: {answers[q.num] ?? "—"}) {q.opciones[answers[q.num] as "A"|"B"|"C"|"D"] ?? "sin responder"}</p>
              <p className="text-sm text-green-700">Correcta: {q.correcta}) {q.opciones[q.correcta]}</p>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const OPTS = ["A", "B", "C", "D"] as const
  const answered = Object.keys(answers).length

  return (
    <div>
      <div className="sticky top-0 bg-gray-50 py-3 mb-6 border-b flex items-center justify-between">
        <span className="text-sm text-gray-500">{answered}/{cuestionario.preguntas.length} respondidas</span>
        <button onClick={handleSubmit}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm hover:bg-blue-700 disabled:opacity-40"
          disabled={answered === 0}>
          Entregar
        </button>
      </div>

      <div className="space-y-8">
        {cuestionario.preguntas.map(q => (
          <div key={q.num}>
            <p className="font-medium mb-3">{q.num}. {q.pregunta}</p>
            <div className="space-y-2">
              {OPTS.map(opt => (
                <button key={opt} onClick={() => setAnswer(q.num, opt)}
                  className={`w-full text-left p-3 rounded-xl border text-sm transition-colors ${
                    answers[q.num] === opt
                      ? "border-blue-500 bg-blue-50 text-blue-800"
                      : "border-gray-200 hover:border-gray-400"
                  }`}>
                  <span className="font-semibold mr-2">{opt})</span>{q.opciones[opt]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex justify-end">
        <button onClick={handleSubmit}
          className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-40"
          disabled={answered === 0}>
          Entregar examen
        </button>
      </div>
    </div>
  )
}
