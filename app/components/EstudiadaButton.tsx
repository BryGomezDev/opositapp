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
    <button
      onClick={toggle}
      aria-pressed={estudiada}
      title={estudiada ? "Desmarcar" : "Marcar como estudiada"}
      className={`min-h-11 px-[18px] rounded-[10px] text-[15px] font-semibold text-white transition-colors hover:opacity-90 ${
        estudiada ? "bg-temario" : "bg-[#B4233C]"
      }`}
    >
      {estudiada ? "✓ Listo" : "Pendiente"}
    </button>
  )
}
