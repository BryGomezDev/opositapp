"use client"

import { useState, useEffect } from "react"
import { getProgress, updateProgress } from "@/lib/progress"

export default function EstudiadaButton({ slug }: { slug: string }) {
  const [estudiada, setEstudiada] = useState(false)

  useEffect(() => {
    setEstudiada(getProgress().temario.estudiadas.includes(slug))
  }, [slug])

  const toggle = () => {
    updateProgress(p => ({
      ...p,
      temario: {
        estudiadas: estudiada
          ? p.temario.estudiadas.filter(s => s !== slug)
          : [...p.temario.estudiadas, slug],
      },
    }))
    setEstudiada(e => !e)
  }

  return (
    <button onClick={toggle}
      className={`min-h-11 px-[18px] rounded-[10px] text-[15px] font-semibold transition-colors ${
        estudiada
          ? "border border-line-strong bg-surface text-ink hover:border-line"
          : "bg-temario text-white hover:opacity-90"
      }`}>
      {estudiada ? "✓ Estudiada — desmarcar" : "✓ Marcar como estudiada"}
    </button>
  )
}
