import normas from "@/lib/data/temario.json"
import NormaGrid from "@/app/components/NormaGrid"
import type { Norma } from "@/lib/types"

export default function TemarioPage() {
  return (
    <main className="max-w-3xl mx-auto p-8">
      <a href="/" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Inicio</a>
      <h1 className="text-2xl font-bold mb-2">Temario</h1>
      <p className="text-gray-500 mb-8">{(normas as Norma[]).length} normas</p>
      <NormaGrid normas={normas as Norma[]} />
    </main>
  )
}
