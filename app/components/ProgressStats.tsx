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

  if (!progress) return <div className="h-24 animate-pulse bg-gray-100 rounded-xl" />

  const respondidas = Object.keys(progress.constitucion.respondidas).length
  const correctas = respondidas - progress.constitucion.falladas.length
  const pctConst = totalPreguntas > 0 ? Math.round((correctas / totalPreguntas) * 100) : 0
  const normasEstudiadas = progress.temario.estudiadas.length
  const simulacrosHechos = Object.keys(progress.simulacros.resultados).length
  const notaMedia = simulacrosHechos > 0
    ? Math.round(Object.values(progress.simulacros.resultados).reduce((s, r) => s + (r.aciertos / r.total) * 10, 0) / simulacrosHechos * 10) / 10
    : null

  return (
    <div className="grid grid-cols-3 gap-4">
      <StatCard label="Constitución" value={`${pctConst}%`} sub={`${correctas}/${totalPreguntas} correctas`} color="blue" />
      <StatCard label="Temario" value={`${normasEstudiadas}/${totalNormas}`} sub="normas estudiadas" color="green" />
      <StatCard label="Simulacros" value={`${simulacrosHechos}/${totalSimulacros}`} sub={notaMedia ? `nota media ${notaMedia}` : "sin completar"} color="purple" />
    </div>
  )
}

function StatCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 border-blue-200 text-blue-700",
    green: "bg-green-50 border-green-200 text-green-700",
    purple: "bg-purple-50 border-purple-200 text-purple-700",
  }
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <div className="text-sm font-medium opacity-70">{label}</div>
      <div className="text-3xl font-bold mt-1">{value}</div>
      <div className="text-xs mt-1 opacity-70">{sub}</div>
    </div>
  )
}
