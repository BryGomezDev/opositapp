import { notFound } from "next/navigation"
import normas from "@/lib/data/temario.json"
import EstudiadaButton from "@/app/components/EstudiadaButton"
import type { Norma } from "@/lib/types"

export function generateStaticParams() {
  return (normas as Norma[]).map(n => ({ slug: n.slug }))
}

export default async function NormaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const norma = (normas as Norma[]).find(n => n.slug === slug)
  if (!norma) notFound()

  return (
    <main className="max-w-2xl mx-auto p-8">
      <a href="/temario" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Temario</a>
      <div className="text-xs text-gray-400 mb-1">§ {norma.seccion}</div>
      <h1 className="text-2xl font-bold mb-6">{norma.titulo}</h1>

      <div className="mb-6">
        <EstudiadaButton slug={norma.slug} />
      </div>

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Resumen</h2>
        <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-line">{norma.resumen}</div>
      </section>

      <section className="p-5 bg-amber-50 border border-amber-200 rounded-xl">
        <h2 className="text-sm font-semibold text-amber-700 uppercase tracking-wide mb-2">Regla mnemotécnica</h2>
        <p className="text-amber-900">{norma.mnemonico}</p>
      </section>
    </main>
  )
}
