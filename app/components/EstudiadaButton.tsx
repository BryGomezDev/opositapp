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
      className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
        estudiada
          ? "bg-green-100 text-green-700 hover:bg-green-200"
          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}>
      {estudiada ? "✓ Marcada como estudiada" : "Marcar como estudiada"}
    </button>
  )
}
