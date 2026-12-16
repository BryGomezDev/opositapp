import constituciones from "@/lib/data/constitucion.json"
import constitTexto from "@/lib/data/constitucion-texto.json"
import TestEngine from "@/app/components/TestEngine"
import type { Articulo, ArticuloTexto } from "@/lib/types"

export default function ConstitucionPage() {
  const allPreguntas = (constituciones as Articulo[]).flatMap(a => a.preguntas)
  const textos: Record<number, string> = {}
  for (const a of (constitTexto as { articulos: ArticuloTexto[] }).articulos) {
    textos[a.num] = a.texto
  }
  return (
    <main className="max-w-3xl mx-auto px-6 py-12">
      <a href="/" className="text-sm text-ink-soft hover:text-ink mb-6 inline-block">← Inicio</a>
      <h1 className="font-serif font-bold text-3xl text-ink mb-8">Constitución Española</h1>
      <TestEngine preguntas={allPreguntas} textos={textos} />
    </main>
  )
}
