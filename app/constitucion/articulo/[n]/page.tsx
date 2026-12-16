import Link from "next/link"
import { notFound } from "next/navigation"
import constitTexto from "@/lib/data/constitucion-texto.json"
import TextoLegal from "@/app/components/TextoLegal"
import type { ArticuloTexto } from "@/lib/types"

const { articulos } = constitTexto as { articulos: ArticuloTexto[]; disposiciones: unknown[] }

export function generateStaticParams() {
  return articulos.map(a => ({ n: String(a.num) }))
}

export default async function ArticuloPage({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params
  const num = Number(n)
  const idx = articulos.findIndex(a => a.num === num)
  if (idx === -1) notFound()
  const a = articulos[idx]
  const prev = articulos[idx - 1] ?? null
  const next = articulos[idx + 1] ?? null

  return (
    <main className="max-w-[720px] mx-auto px-6 py-12 flex flex-col gap-6">
      <Link
        href="/temario/2-constitucion-espanola#articulos"
        className="text-[15px] font-medium text-ink-soft hover:text-ink"
      >
        ← Constitución
      </Link>

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-col gap-0.5">
          {a.titulo && (
            <span className="text-[14px] font-semibold text-temario">{a.titulo}</span>
          )}
          {a.capitulo && (
            <span className="text-[14px] text-ink-soft">{a.capitulo}</span>
          )}
          {a.seccion && (
            <span className="text-[14px] text-ink-soft">{a.seccion}</span>
          )}
        </div>
        <h1 className="font-serif font-bold text-[36px] leading-[1.15] text-ink">
          Artículo {a.num}
        </h1>
      </div>

      <section className="bg-surface border border-line rounded-[18px] px-8 py-7">
        <TextoLegal texto={a.texto} />
      </section>

      <div className="flex justify-between gap-3 flex-wrap">
        {prev ? (
          <Link
            href={`/constitucion/articulo/${prev.num}`}
            className="min-h-11 flex items-center px-[18px] rounded-[10px] border border-line-strong bg-surface text-ink text-[15px] font-medium hover:border-line transition-colors"
          >
            ← Art. {prev.num}
          </Link>
        ) : <span />}
        {next && (
          <Link
            href={`/constitucion/articulo/${next.num}`}
            className="min-h-11 flex items-center px-[18px] rounded-[10px] border border-line-strong bg-surface text-ink text-[15px] font-medium hover:border-line transition-colors"
          >
            Art. {next.num} →
          </Link>
        )}
      </div>
    </main>
  )
}
