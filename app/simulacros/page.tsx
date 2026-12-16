import cuestionarios from "@/lib/data/cuestionarios.json"
import SimulacrosList from "@/app/components/SimulacrosList"
import type { Cuestionario } from "@/lib/types"

export default function SimulacrosPage() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-12">
      <a href="/" className="text-sm text-ink-soft hover:text-ink mb-6 inline-block">← Inicio</a>
      <h1 className="font-serif font-bold text-3xl text-ink mb-1">Simulacros</h1>
      <p className="text-ink-soft mb-8">{(cuestionarios as Cuestionario[]).length} exámenes reales</p>
      <SimulacrosList cuestionarios={cuestionarios as Cuestionario[]} />
    </main>
  )
}
