"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { getProgress, updateProgress } from "@/lib/progress"
import type { Cuestionario, SimulacroResultado, SimulacroEnCurso } from "@/lib/types"

function toNota(r: SimulacroResultado) {
  return Math.round((r.aciertos / r.total) * 10 * 10) / 10
}

export default function SimulacrosList({ cuestionarios }: { cuestionarios: Cuestionario[] }) {
  const [resultados, setResultados] = useState<Record<string, SimulacroResultado>>({})
  const [resultadosPractica, setResultadosPractica] = useState<Record<string, SimulacroResultado>>({})
  const [enCursoSims, setEnCursoSims] = useState<Record<string, SimulacroEnCurso>>({})
  const [pendingReset, setPendingReset] = useState<{ id: string; modo: "examen" | "practica" } | null>(null)

  useEffect(() => {
    const p = getProgress()
    setResultados(p.simulacros.resultados)
    setResultadosPractica(p.simulacros.resultadosPractica ?? {})
    setEnCursoSims(p.enCurso?.simulacros ?? {})
  }, [])

  const doResetFromList = (id: string, modo: "examen" | "practica") => {
    setPendingReset(null)
    setEnCursoSims(prev => {
      const enc = prev[id]
      if (!enc) return prev
      const remaining: SimulacroEnCurso = {}
      if (modo !== "examen" && enc.examen) remaining.examen = enc.examen
      if (modo !== "practica" && enc.practica) remaining.practica = enc.practica
      if (Object.keys(remaining).length === 0) {
        const next = { ...prev }; delete next[id]; return next
      }
      return { ...prev, [id]: remaining }
    })
    updateProgress(p => {
      const enc = p.enCurso?.simulacros?.[id]
      const remaining: SimulacroEnCurso = {}
      if (modo !== "examen" && enc?.examen) remaining.examen = enc.examen
      if (modo !== "practica" && enc?.practica) remaining.practica = enc.practica
      const nextSims = { ...p.enCurso?.simulacros }
      if (Object.keys(remaining).length > 0) nextSims[id] = remaining
      else delete nextSims[id]
      return { ...p, enCurso: { ...p.enCurso, simulacros: nextSims } }
    })
  }

  return (
    <div className="space-y-3">
      {cuestionarios.map(c => {
        const rEx = resultados[c.id]
        const rPr = resultadosPractica[c.id]
        const notaEx = rEx ? toNota(rEx) : null
        const notaPr = rPr ? toNota(rPr) : null
        const enc = enCursoSims[c.id]
        const exEnc = enc?.examen
        const prEnc = enc?.practica
        const exAnswered = exEnc ? Object.values(exEnc.respuestas).filter(v => v !== null).length : null
        const prDone = prEnc ? Object.keys(prEnc.respuestas).length : null
        const hasEnCurso = !!(exEnc || prEnc)
        const hasAnyResult = notaEx !== null || notaPr !== null
        const isConfirmingEx = pendingReset?.id === c.id && pendingReset.modo === "examen"
        const isConfirmingPr = pendingReset?.id === c.id && pendingReset.modo === "practica"

        return (
          <div key={c.id}
            className="flex items-start justify-between gap-4 p-5 bg-surface border border-line rounded-2xl">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink truncate">{c.convocatoria} — Modelo {c.modelo}</div>
              <div className="text-sm text-ink-soft mt-0.5">{c.fecha} · {c.preguntas.length} preguntas</div>

              {/* Examen: en curso o nota */}
              {exEnc !== undefined && exAnswered !== null ? (
                isConfirmingEx ? (
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-error">¿Reiniciar examen?</span>
                    <button onClick={() => doResetFromList(c.id, "examen")}
                      className="text-xs font-semibold text-error hover:opacity-80 transition-opacity">
                      Sí, reiniciar
                    </button>
                    <button onClick={() => setPendingReset(null)}
                      className="text-xs text-ink-soft hover:text-ink transition-colors">
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-xs text-primary">Examen: {exAnswered} de {c.preguntas.length} respondidas</span>
                    <button onClick={() => setPendingReset({ id: c.id, modo: "examen" })}
                      className="text-xs text-ink-faint hover:text-error transition-colors">
                      Reiniciar
                    </button>
                  </div>
                )
              ) : notaEx !== null ? (
                <div className="text-xs text-ink-faint mt-1">Examen: {notaEx}/10</div>
              ) : null}

              {/* Práctica: en curso o nota */}
              {prEnc !== undefined && prDone !== null ? (
                isConfirmingPr ? (
                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-error">¿Reiniciar práctica?</span>
                    <button onClick={() => doResetFromList(c.id, "practica")}
                      className="text-xs font-semibold text-error hover:opacity-80 transition-opacity">
                      Sí, reiniciar
                    </button>
                    <button onClick={() => setPendingReset(null)}
                      className="text-xs text-ink-soft hover:text-ink transition-colors">
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-xs text-primary">Práctica: {prDone} de {c.preguntas.length} completadas</span>
                    <button onClick={() => setPendingReset({ id: c.id, modo: "practica" })}
                      className="text-xs text-ink-faint hover:text-error transition-colors">
                      Reiniciar
                    </button>
                  </div>
                )
              ) : notaPr !== null ? (
                <div className="text-xs text-ink-faint mt-1">Práctica: {notaPr}/10</div>
              ) : null}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Link href={`/simulacros/${c.id}`}
                className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-90 ${
                  hasEnCurso
                    ? "bg-primary text-white"
                    : hasAnyResult
                    ? "bg-surface border border-line-strong text-ink"
                    : "bg-simulacro text-white"
                }`}>
                {hasEnCurso ? "Continuar" : hasAnyResult ? "Repetir" : "Empezar"}
              </Link>
            </div>
          </div>
        )
      })}
    </div>
  )
}
