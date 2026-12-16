import normas from "@/lib/data/temario.json"
import NormaGrid from "@/app/components/NormaGrid"
import type { Norma } from "@/lib/types"

export default function TemarioPage() {
  return (
    <main className="max-w-[960px] mx-auto px-6 py-12">
      <a href="/" className="text-[15px] font-medium text-ink-soft hover:text-ink mb-6 inline-block">← Inicio</a>
      <NormaGrid normas={normas as Norma[]} />
    </main>
  )
}
