import constituciones from "@/lib/data/constitucion.json"
import TestEngine from "@/app/components/TestEngine"
import type { Articulo } from "@/lib/types"

export default function ConstitucionPage() {
  const allPreguntas = (constituciones as Articulo[]).flatMap(a => a.preguntas)
  return (
    <main className="max-w-2xl mx-auto p-8">
      <a href="/" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Inicio</a>
      <h1 className="text-2xl font-bold mb-8">Test — Constitución Española</h1>
      <TestEngine preguntas={allPreguntas} />
    </main>
  )
}
