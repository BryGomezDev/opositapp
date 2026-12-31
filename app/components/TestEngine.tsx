"use client"

import { useState, useEffect, startTransition } from "react"
import { updateProgress, getProgress } from "@/lib/progress"
import TextoLegal from "@/app/components/TextoLegal"
import type { Pregunta, Letra } from "@/lib/types"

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
  const [loaded, setLoaded] = useState(false)
  const [queue, setQueue] = useState<Pregunta[]>([])
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [respuestas, setRespuestas] = useState<Record<string, Letra>>({})
  const [finished, setFinished] = useState(false)
  const [verTexto, setVerTexto] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    const p = getProgress()
    const enc = p.enCurso?.constitucion
    const existingIds = new Set(preguntas.map(q => q.id))

    if (enc && enc.cola.length > 0) {
      const filtered = enc.cola.filter(id => existingIds.has(id))
      const restored = filtered.map(id => preguntas.find(q => q.id === id)!).filter(Boolean)
      if (restored.length > 0 && enc.idx < restored.length) {
        setQueue(restored)
        setIdx(enc.idx)
        setRespuestas(enc.respuestas)
        setSelected(enc.respuestas[restored[enc.idx]?.id] ?? null)
        setLoaded(true)
        return
      }
    }

    startTransition(() => {
      const shuffled = shuffle(preguntas)
      setQueue(shuffled)
      setIdx(0)
      setRespuestas({})
      setSelected(null)
      updateProgress(prev => ({
        ...prev,
        enCurso: { ...prev.enCurso, constitucion: { cola: shuffled.map(q => q.id), idx: 0, respuestas: {} } },
      }))
      setLoaded(true)
    })
  }, [preguntas])


  if (!loaded) return <div className="h-24 animate-pulse bg-line rounded-2xl" />

  const current = queue[idx]
  if (!current) return null
  const artNum = Number(current.id.replace("const-", "").replace(/-\d+$/, ""))

  const correct = Object.entries(respuestas).filter(([id, ans]) => preguntas.find(q => q.id === id)?.correcta === ans).length
  const wrong = Object.keys(respuestas).length - correct

  const handleAnswer = (option: string) => {
    if (selected) return
    setSelected(option)
    const letra = option as Letra
    const isCorrect = letra === current.correcta
    const newR = { ...respuestas, [current.id]: letra }
    setRespuestas(newR)

    updateProgress(p => ({
      ...p,
      constitucion: {
        respondidas: { ...p.constitucion.respondidas, [current.id]: letra },
        falladas: isCorrect
          ? p.constitucion.falladas.filter(id => id !== current.id)
          : [...new Set([...p.constitucion.falladas, current.id])],
      },
      enCurso: {
        ...p.enCurso,
        constitucion: {
          cola: p.enCurso?.constitucion?.cola ?? queue.map(q => q.id),
          idx: p.enCurso?.constitucion?.idx ?? idx,
          respuestas: newR,
        },
      },
    }))
  }

  const handleNext = () => {
    setVerTexto(false)
    if (idx + 1 >= queue.length) {
      updateProgress(p => {
        const rest = { ...p.enCurso }
        delete rest.constitucion
        return { ...p, enCurso: rest }
      })
      setFinished(true)
      return
    }
    const newIdx = idx + 1
    setIdx(newIdx)
    setSelected(respuestas[queue[newIdx]?.id] ?? null)
    updateProgress(p => ({
      ...p,
      enCurso: {
        ...p.enCurso,
        constitucion: {
          ...(p.enCurso?.constitucion ?? { cola: queue.map(q => q.id), respuestas }),
          idx: newIdx,
        },
      },
    }))
  }

  const handleReset = () => {
    const shuffled = shuffle(preguntas)
    setQueue(shuffled)
    setIdx(0)
    setRespuestas({})
    setSelected(null)
    setFinished(false)
    setConfirmReset(false)
    updateProgress(p => ({
      ...p,
      enCurso: { ...p.enCurso, constitucion: { cola: shuffled.map(q => q.id), idx: 0, respuestas: {} } },
    }))
  }

  if (finished) {
    const pct = Math.round((correct / queue.length) * 100)
    return (
      <div className="text-center py-16">
        <div className="text-6xl font-bold text-ink mb-3">{pct}%</div>
        <p className="text-ink-soft mb-8">{correct} de {queue.length} respuestas correctas</p>
        <button onClick={() => setConfirmReset(true)}
          className="px-6 py-3 bg-primary text-white rounded-xl font-semibold hover:opacity-90 transition-opacity">
          Empezar de nuevo
        </button>
        {confirmReset && <ConfirmReset onConfirm={handleReset} onCancel={() => setConfirmReset(false)} />}
      </div>
    )
  }

  const OPTS = ["A", "B", "C", "D"] as const
  const pct = Math.round((idx / queue.length) * 100)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex justify-between text-sm text-ink-soft tabular-nums">
          <span>Pregunta {idx + 1} de {queue.length}</span>
          <span>
            <b className="text-ok">{correct}</b> correctas · <b className="text-error">{wrong}</b> falladas
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-line">
          <div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between items-center">
          <span className="text-xs text-ink-faint">Tu avance se guarda solo</span>
          <button onClick={() => setConfirmReset(true)}
            className="text-xs text-ink-faint hover:text-ink-soft transition-colors">
            Empezar de nuevo
          </button>
        </div>
      </div>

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

      {confirmReset && <ConfirmReset onConfirm={handleReset} onCancel={() => setConfirmReset(false)} />}
    </div>
  )
}

function ConfirmReset({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
      <div className="bg-surface rounded-2xl border border-line p-6 max-w-sm w-full shadow-xl">
        <h2 className="font-semibold text-ink text-[17px] mb-2">¿Empezar de nuevo?</h2>
        <p className="text-[15px] text-ink-soft mb-6">Se perderá tu progreso en este test.</p>
        <div className="flex gap-3">
          <button onClick={onCancel}
            className="flex-1 min-h-11 bg-surface border border-line-strong rounded-xl text-[15px] font-medium text-ink hover:border-line transition-colors">
            Cancelar
          </button>
          <button onClick={onConfirm}
            className="flex-1 min-h-11 bg-primary text-white rounded-xl text-[15px] font-semibold hover:opacity-90 transition-opacity">
            Empezar de nuevo
          </button>
        </div>
      </div>
    </div>
  )
}
