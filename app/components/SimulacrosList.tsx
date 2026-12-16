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
        return (
          <Link key={c.id} href={`/simulacros/${c.id}`}
            className="flex items-center justify-between p-4 rounded-xl border border-gray-200 hover:border-gray-400 bg-white transition-colors">
            <div>
              <div className="font-medium">{c.convocatoria} — Modelo {c.modelo}</div>
              <div className="text-sm text-gray-400">{c.fecha} · {c.preguntas.length} preguntas</div>
            </div>
            {nota !== null && (
              <div className={`text-lg font-bold ${nota >= 5 ? "text-green-600" : "text-red-500"}`}>
                {nota}/10
              </div>
            )}
          </Link>
        )
      })}
    </div>
  )
}
