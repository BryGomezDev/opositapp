"use client"

import { useState, useCallback } from "react"
import { updateProgress } from "@/lib/progress"
import type { Pregunta } from "@/lib/types"

type Props = { preguntas: Pregunta[] }

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function TestEngine({ preguntas }: Props) {
  const [queue] = useState(() => shuffle(preguntas))
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [score, setScore] = useState({ correct: 0, total: 0 })
  const [finished, setFinished] = useState(false)

  const current = queue[idx]

  const handleAnswer = useCallback((option: string) => {
    if (selected) return
    setSelected(option)
    const isCorrect = option === current.correcta

    updateProgress(p => ({
      ...p,
      constitucion: {
        respondidas: { ...p.constitucion.respondidas, [current.id]: option as "A"|"B"|"C"|"D" },
        falladas: isCorrect
          ? p.constitucion.falladas.filter(id => id !== current.id)
          : [...new Set([...p.constitucion.falladas, current.id])],
      },
    }))

    setScore(s => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }))
  }, [selected, current])

  const handleNext = () => {
    if (idx + 1 >= queue.length) { setFinished(true); return }
    setIdx(i => i + 1)
    setSelected(null)
  }

  if (finished) {
    const pct = Math.round((score.correct / score.total) * 100)
    return (
      <div className="text-center py-16">
        <div className="text-6xl font-bold mb-4">{pct}%</div>
        <p className="text-gray-500 mb-8">{score.correct} de {score.total} respuestas correctas</p>
        <button onClick={() => { setIdx(0); setSelected(null); setFinished(false); setScore({ correct: 0, total: 0 }) }}
          className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
          Repetir test
        </button>
      </div>
    )
  }

  const OPTS = ["A", "B", "C", "D"] as const

  return (
    <div>
      <div className="flex justify-between text-sm text-gray-400 mb-6">
        <span>{idx + 1} / {queue.length}</span>
        <span>{score.correct} correctas</span>
      </div>

      <p className="text-sm text-gray-500 mb-2">{current.id.replace('const-', 'Art. ').replace(/-\d+$/, '')}</p>
      <h2 className="text-lg font-medium mb-6">{current.pregunta}</h2>

      <div className="space-y-3">
        {OPTS.map(opt => {
          let cls = "w-full text-left p-4 rounded-xl border transition-colors "
          if (!selected) {
            cls += "border-gray-200 hover:border-gray-400 hover:bg-white"
          } else if (opt === current.correcta) {
            cls += "border-green-500 bg-green-50 text-green-800"
          } else if (opt === selected) {
            cls += "border-red-400 bg-red-50 text-red-800"
          } else {
            cls += "border-gray-200 opacity-50"
          }
          return (
            <button key={opt} className={cls} onClick={() => handleAnswer(opt)}>
              <span className="font-semibold mr-2">{opt})</span>{current.opciones[opt]}
            </button>
          )
        })}
      </div>

      {selected && (
        <div className="mt-6 p-4 bg-gray-50 rounded-xl text-sm text-gray-700">
          <strong>Explicación:</strong> {current.explicacion}
        </div>
      )}

      {selected && (
        <button onClick={handleNext}
          className="mt-4 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
          Siguiente →
        </button>
      )}
    </div>
  )
}
