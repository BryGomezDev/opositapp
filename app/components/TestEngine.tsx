"use client"

import { useState, useCallback, useEffect, startTransition } from "react"
import { updateProgress } from "@/lib/progress"
import TextoLegal from "@/app/components/TextoLegal"
import type { Pregunta } from "@/lib/types"

type Props = { preguntas: Pregunta[]; textos: Record<number, string> }

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function TestEngine({ preguntas, textos }: Props) {
  const [queue, setQueue] = useState(preguntas)
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [score, setScore] = useState({ correct: 0, wrong: 0, total: 0 })
  const [finished, setFinished] = useState(false)
  const [verTexto, setVerTexto] = useState(false)

  useEffect(() => {
    startTransition(() => setQueue(shuffle(preguntas)))
  }, [preguntas])

  // Close inline article when question changes
  useEffect(() => { setVerTexto(false) }, [idx])

  const current = queue[idx]
  const artNum = Number(current.id.replace('const-', '').replace(/-\d+$/, ''))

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

    setScore(s => ({
      correct: s.correct + (isCorrect ? 1 : 0),
      wrong: s.wrong + (isCorrect ? 0 : 1),
      total: s.total + 1,
    }))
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
        <div className="text-6xl font-bold text-ink mb-3">{pct}%</div>
        <p className="text-ink-soft mb-8">{score.correct} de {score.total} respuestas correctas</p>
        <button onClick={() => { setIdx(0); setSelected(null); setFinished(false); setScore({ correct: 0, wrong: 0, total: 0 }) }}
          className="px-6 py-3 bg-primary text-white rounded-xl font-semibold hover:opacity-90 transition-opacity">
          Repetir test
        </button>
      </div>
    )
  }

  const OPTS = ["A", "B", "C", "D"] as const
  const pct = Math.round((idx / queue.length) * 100)

  return (
    <div className="flex flex-col gap-6">
      {/* Counter + progress bar */}
      <div className="flex flex-col gap-3">
        <div className="flex justify-between text-sm text-ink-soft tabular-nums">
          <span>Pregunta {idx + 1} de {queue.length}</span>
          <span>
            <b className="text-ok">{score.correct}</b> correctas · <b className="text-error">{score.wrong}</b> falladas
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-line">
          <div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Question card */}
      <div className="bg-surface border border-line rounded-[18px] p-7 flex flex-col gap-[18px]">
        <a
          href={`/constitucion/articulo/${artNum}`}
          target="_blank"
          rel="noreferrer"
          className="self-start text-[13px] font-semibold text-primary bg-primary-soft px-2.5 py-1 rounded-full hover:opacity-80 transition-opacity"
        >
          Art. {artNum}
        </a>

        <p className="m-0 font-serif text-[21px] leading-[1.5] text-ink">{current.pregunta}</p>

        <div className="flex flex-col gap-2.5">
          {OPTS.map(opt => {
            let cls = "text-left min-h-14 px-4 py-3.5 rounded-xl border transition-colors flex gap-3 items-start "
            if (!selected) {
              cls += "border-line bg-surface text-ink hover:border-line-strong"
            } else if (opt === current.correcta) {
              cls += "border-2 border-ok bg-ok-soft text-ink"
            } else if (opt === selected) {
              cls += "border-2 border-error bg-error-soft text-ink"
            } else {
              cls += "border-line bg-surface text-ink-soft"
            }
            return (
              <button key={opt} className={cls} onClick={() => handleAnswer(opt)}>
                <b className={`shrink-0 ${selected && opt !== current.correcta && opt !== selected ? "text-ink-faint" : selected && opt === current.correcta ? "text-ok" : selected && opt === selected ? "text-error" : "text-ink-faint"}`}>
                  {opt}
                </b>
                <span className="flex-1">{current.opciones[opt]}</span>
                {selected && opt === current.correcta && (
                  <span className="ml-auto text-[13px] font-semibold text-ok whitespace-nowrap">✓ Correcta</span>
                )}
                {selected && opt === selected && opt !== current.correcta && (
                  <span className="ml-auto text-[13px] font-semibold text-error whitespace-nowrap">✗ Tu respuesta</span>
                )}
              </button>
            )
          })}
        </div>

        {selected && (
          <div className="bg-paper rounded-xl px-[18px] py-4 text-[15px] leading-[1.6] text-ink">
            <strong>Explicación:</strong> {current.explicacion}
          </div>
        )}
      </div>

      {/* Inline article viewer */}
      {verTexto && textos[artNum] && (
        <div className="bg-surface border border-line rounded-[18px] px-8 py-7 flex flex-col gap-5">
          <h3 className="text-[13px] font-semibold uppercase tracking-[.08em] text-ink-faint">
            Artículo {artNum}
          </h3>
          <TextoLegal texto={textos[artNum]} />
          <a
            href={`/constitucion/articulo/${artNum}`}
            target="_blank"
            rel="noreferrer"
            className="self-start text-[14px] font-medium text-primary hover:underline"
          >
            Abrir página del artículo ↗
          </a>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex justify-end gap-3 flex-wrap">
        <button
          onClick={() => setVerTexto(v => !v)}
          aria-expanded={verTexto}
          disabled={!selected}
          className="min-h-12 flex items-center px-[22px] rounded-xl border border-line-strong bg-surface text-ink font-medium text-[15px] hover:border-line transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none"
        >
          {verTexto ? "Cerrar artículo" : `Ver artículo ${artNum}`}
        </button>
        {selected && (
          <button onClick={handleNext}
            className="min-h-12 px-[26px] bg-primary text-white rounded-xl font-semibold text-[15px] hover:opacity-90 transition-opacity">
            Siguiente pregunta →
          </button>
        )}
      </div>
    </div>
  )
}
