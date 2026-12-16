import cuestionarios from "@/lib/data/cuestionarios.json"
import SimulacrosList from "@/app/components/SimulacrosList"
import type { Cuestionario } from "@/lib/types"

export default function SimulacrosPage() {
  return (
    <main className="max-w-2xl mx-auto p-8">
      <a href="/" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Inicio</a>
      <h1 className="text-2xl font-bold mb-2">Simulacros</h1>
      <p className="text-gray-500 mb-8">{(cuestionarios as Cuestionario[]).length} exámenes reales</p>
      <SimulacrosList cuestionarios={cuestionarios as Cuestionario[]} />
    </main>
  )
}
