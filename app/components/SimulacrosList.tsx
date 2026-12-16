"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { getProgress } from "@/lib/progress"
import type { Cuestionario, SimulacroResultado } from "@/lib/types"

export default function SimulacrosList({ cuestionarios }: { cuestionarios: Cuestionario[] }) {
  const [resultados, setResultados] = useState<Record<string, SimulacroResultado>>({})
  useEffect(() => { setResultados(getProgress().simulacros.resultados) }, [])

  return (
    <div className="space-y-3">
      {cuestionarios.map(c => {
        const r = resultados[c.id]
        const nota = r ? Math.round((r.aciertos / r.total) * 10 * 10) / 10 : null
        const enBlanco = r ? r.total - r.aciertos - (r.total - r.aciertos) : 0
        return (
          <div key={c.id}
            className="flex items-center justify-between gap-4 p-5 bg-surface border border-line rounded-2xl">
            <div className="min-w-0">
              <div className="font-semibold text-ink truncate">{c.convocatoria} — Modelo {c.modelo}</div>
              <div className="text-sm text-ink-soft mt-0.5">{c.fecha} · {c.preguntas.length} preguntas</div>
              {r && (
                <div className="text-xs text-ink-faint mt-1">
                  {r.aciertos} aciertos · {r.total - r.aciertos} fallos
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {nota !== null && (
                <div className="text-right">
                  <div className="text-2xl font-semibold text-simulacro">{nota}/10</div>
                </div>
              )}
              <Link href={`/simulacros/${c.id}`}
                className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-90 ${
                  nota !== null
                    ? "bg-surface border border-line-strong text-ink"
                    : "bg-simulacro text-white"
                }`}>
                {nota !== null ? "Repetir" : "Empezar"}
              </Link>
            </div>
          </div>
        )
      })}
    </div>
  )
}
