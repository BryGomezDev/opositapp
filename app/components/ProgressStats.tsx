"use client"

import { useEffect, useState } from "react"
import { getProgress } from "@/lib/progress"
import type { Progress } from "@/lib/types"

type Props = {
  totalPreguntas: number
  totalNormas: number
  totalSimulacros: number
}

export default function ProgressStats({ totalPreguntas, totalNormas, totalSimulacros }: Props) {
  const [progress, setProgress] = useState<Progress | null>(null)

  useEffect(() => { setProgress(getProgress()) }, [])

  if (!progress) return <div className="h-24 animate-pulse bg-line rounded-2xl" />

  const respondidas = Object.keys(progress.constitucion.respondidas).length
  const correctas = respondidas - progress.constitucion.falladas.length
  const pctConst = totalPreguntas > 0 ? Math.round((correctas / totalPreguntas) * 100) : 0
  const encConst = progress.enCurso?.constitucion
  const normasEstudiadas = progress.temario.estudiadas.length
  const pctTemario = totalNormas > 0 ? Math.round((normasEstudiadas / totalNormas) * 100) : 0
  const simulacrosHechos = Object.keys(progress.simulacros.resultados).length
  const pctSimulacros = totalSimulacros > 0 ? Math.round((simulacrosHechos / totalSimulacros) * 100) : 0
  const mejorNota = simulacrosHechos > 0
    ? Math.max(...Object.values(progress.simulacros.resultados).map(r => Math.round((r.aciertos / r.total) * 100) / 10))
    : null

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <StatCard
        label="Constitución" labelColor="text-primary"
        value={`${pctConst}%`}
        barColor="bg-primary" barBg="bg-primary-soft" pct={pctConst}
        sub={encConst && encConst.cola.length > 0
          ? `En la preg. ${encConst.idx + 1} de ${encConst.cola.length}`
          : `${correctas} de ${totalPreguntas} correctas`}
      />
      <StatCard
        label="Temario" labelColor="text-temario"
        value={`${normasEstudiadas} / ${totalNormas}`}
        barColor="bg-temario" barBg="bg-temario-soft" pct={pctTemario}
        sub="normas estudiadas"
      />
      <StatCard
        label="Simulacros" labelColor="text-simulacro"
        value={`${simulacrosHechos} / ${totalSimulacros}`}
        barColor="bg-simulacro" barBg="bg-simulacro-soft" pct={pctSimulacros}
        sub={mejorNota !== null ? `mejor nota: ${mejorNota}` : "sin completar"}
      />
    </div>
  )
}

function StatCard({ label, labelColor, value, sub, pct, barColor, barBg }: {
  label: string; labelColor: string; value: string; sub: string
  pct: number; barColor: string; barBg: string
}) {
  return (
    <div className="bg-surface border border-line rounded-2xl p-5 flex flex-col gap-2.5">
      <span className={`text-sm font-semibold ${labelColor}`}>{label}</span>
      <span className="text-[34px] font-semibold leading-none tabular-nums text-ink">{value}</span>
      <div className={`h-2 rounded-full ${barBg}`}>
        <div className={`h-2 rounded-full ${barColor} transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-sm text-ink-soft">{sub}</span>
    </div>
  )
}
