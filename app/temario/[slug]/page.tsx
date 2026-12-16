import Link from "next/link"
import { notFound } from "next/navigation"
import normas from "@/lib/data/temario.json"
import constitTexto from "@/lib/data/constitucion-texto.json"
import EstudiadaButton from "@/app/components/EstudiadaButton"
import type { Norma, ArticuloTexto } from "@/lib/types"

export function generateStaticParams() {
  return (normas as Norma[]).map(n => ({ slug: n.slug }))
}

function formatResumen(resumen: string) {
  const parts = resumen.split(/(?=T[ÍI]TULO\s)/i)
  if (parts.length <= 1) {
    return <p className="font-serif text-[18px] leading-[1.7] text-ink">{resumen}</p>
  }
  return (
    <>
      {parts.map((part, i) => {
        if (!part.trim()) return null
        const newline = part.indexOf('\n')
        if (newline === -1) {
          return <h3 key={i} className="font-serif font-semibold text-[19px] text-ink mt-2">{part.trim()}</h3>
        }
        const heading = part.slice(0, newline).trim()
        const body = part.slice(newline + 1).trim()
        return (
          <div key={i} className={i > 0 ? "mt-2" : undefined}>
            <h3 className="font-serif font-semibold text-[19px] text-ink">{heading}</h3>
            {body && <p className="font-serif text-[18px] leading-[1.7] text-ink mt-1">{body}</p>}
          </div>
        )
      })}
    </>
  )
}

type Grupo = {
  titulo: string
  capitulos: {
    capitulo: string | null
    secciones: {
      seccion: string | null
      arts: ArticuloTexto[]
    }[]
  }[]
}

function buildGrupos(articulos: ArticuloTexto[]): Grupo[] {
  const grupos: Grupo[] = []
  for (const a of articulos) {
    let g = grupos.find(g => g.titulo === a.titulo)
    if (!g) { g = { titulo: a.titulo, capitulos: [] }; grupos.push(g) }
    let cap = g.capitulos.find(c => c.capitulo === a.capitulo)
    if (!cap) { cap = { capitulo: a.capitulo, secciones: [] }; g.capitulos.push(cap) }
    let sec = cap.secciones.find(s => s.seccion === a.seccion)
    if (!sec) { sec = { seccion: a.seccion, arts: [] }; cap.secciones.push(sec) }
    sec.arts.push(a)
  }
  return grupos
}

function ArticuladoIndex() {
  const articulos = (constitTexto as { articulos: ArticuloTexto[] }).articulos
  const grupos = buildGrupos(articulos)

  return (
    <section id="articulos" className="bg-surface border border-line rounded-[18px] px-8 py-7 flex flex-col gap-6">
      <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-ink-faint">Articulado</h2>
      <div className="flex flex-col gap-6">
        {grupos.map(g => (
          <div key={g.titulo} className="flex flex-col gap-3">
            <h3 className="font-serif font-semibold text-[17px] text-ink">{g.titulo}</h3>
            {g.capitulos.map(cap => (
              <div key={cap.capitulo ?? "_"} className="flex flex-col gap-2">
                {cap.capitulo && (
                  <p className="text-[13px] text-ink-soft">{cap.capitulo}</p>
                )}
                {cap.secciones.map(sec => (
                  <div key={sec.seccion ?? "_"} className="flex flex-col gap-1.5">
                    {sec.seccion && (
                      <p className="text-[12px] text-ink-faint">{sec.seccion}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {sec.arts.map(a => (
                        <Link
                          key={a.num}
                          href={`/constitucion/articulo/${a.num}`}
                          title={`Artículo ${a.num}`}
                          aria-label={`Artículo ${a.num}`}
                          className="min-w-11 h-11 flex items-center justify-center rounded-[10px] border border-line-strong bg-surface text-ink text-[14px] font-medium hover:border-primary transition-colors px-2"
                        >
                          {a.num}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      <Link
        href="/constitucion/disposiciones"
        className="text-[15px] font-medium text-primary hover:underline"
      >
        Disposiciones adicionales, transitorias, derogatoria y final →
      </Link>
    </section>
  )
}

export default async function NormaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const list = normas as Norma[]
  const idx = list.findIndex(n => n.slug === slug)
  if (idx === -1) notFound()
  const norma = list[idx]
  const next = list[idx + 1] ?? null

  return (
    <main className="max-w-[720px] mx-auto px-6 py-12 flex flex-col gap-6">
      <a href="/temario" className="text-[15px] font-medium text-ink-soft hover:text-ink">← Temario</a>

      <div className="flex flex-col gap-2.5">
        <span className="text-[14px] font-semibold text-temario">§ {norma.seccion}</span>
        <h1 className="font-serif font-bold text-[36px] leading-[1.15] text-ink">{norma.titulo}</h1>
        <div className="mt-1.5">
          <EstudiadaButton slug={norma.slug} />
        </div>
      </div>

      {/* Resumen card */}
      <section className="bg-surface border border-line rounded-[18px] px-8 py-7 flex flex-col gap-4">
        <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-ink-faint">Resumen</h2>
        {formatResumen(norma.resumen)}
      </section>

      {/* Mnemónico card */}
      <section className="bg-memo-soft border border-memo-line rounded-[18px] px-7 py-6 flex flex-col gap-2.5">
        <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-memo">Regla mnemotécnica</h2>
        <p className="text-[17px] leading-[1.65] text-[#3D2E00]">{norma.mnemonico}</p>
      </section>

      {/* Article index — only for Constitución */}
      {slug === "2-constitucion-espanola" && <ArticuladoIndex />}

      {/* Navigation */}
      <div className="flex justify-between gap-3 flex-wrap">
        <a href="/temario"
          className="min-h-11 flex items-center px-[18px] rounded-[10px] border border-line-strong bg-surface text-ink text-[15px] font-medium hover:border-line transition-colors">
          ← Volver al temario
        </a>
        {next && (
          <a href={`/temario/${next.slug}`}
            className="min-h-11 flex items-center px-[18px] rounded-[10px] border border-line-strong bg-surface text-ink text-[15px] font-medium hover:border-line transition-colors">
            § {next.seccion} {next.titulo.split(' ').slice(0, 4).join(' ')}… →
          </a>
        )}
      </div>
    </main>
  )
}
