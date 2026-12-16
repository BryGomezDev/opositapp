import { notFound } from "next/navigation"
import cuestionarios from "@/lib/data/cuestionarios.json"
import SimulacroPractice from "@/app/components/SimulacroPractice"
import type { Cuestionario } from "@/lib/types"

export function generateStaticParams() {
  return (cuestionarios as Cuestionario[]).map(c => ({ id: c.id }))
}

export default async function SimulacroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cuestionario = (cuestionarios as Cuestionario[]).find(c => c.id === id)
  if (!cuestionario) notFound()

  return (
    <main className="max-w-2xl mx-auto p-8">
      <a href="/simulacros" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Simulacros</a>
      <h1 className="text-2xl font-bold mb-1">{cuestionario.convocatoria} — Modelo {cuestionario.modelo}</h1>
      <p className="text-gray-500 mb-8">{cuestionario.fecha} · {cuestionario.preguntas.length} preguntas</p>
      <SimulacroPractice cuestionario={cuestionario} />
    </main>
  )
}
