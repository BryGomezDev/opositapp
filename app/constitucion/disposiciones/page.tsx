import Link from "next/link"
import constitTexto from "@/lib/data/constitucion-texto.json"
import TextoLegal from "@/app/components/TextoLegal"
import type { Disposicion } from "@/lib/types"

const { disposiciones } = constitTexto as { articulos: unknown[]; disposiciones: Disposicion[] }

function slugify(nombre: string) {
  return nombre
    .toLowerCase()
    .replace(/disposición\s+/i, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
}

export default function DisposicionesPage() {
  return (
    <main className="max-w-[720px] mx-auto px-6 py-12 flex flex-col gap-8">
      <Link
        href="/temario/2-constitucion-espanola#articulos"
        className="text-[15px] font-medium text-ink-soft hover:text-ink"
      >
        ← Constitución
      </Link>

      <div className="flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold text-temario">Constitución Española</span>
        <h1 className="font-serif font-bold text-[36px] leading-[1.15] text-ink">Disposiciones</h1>
      </div>

      <div className="flex flex-col gap-10">
        {disposiciones.map(d => (
          <section key={d.nombre} id={slugify(d.nombre)} className="flex flex-col gap-4">
            <h2 className="font-serif font-semibold text-[22px] text-ink">{d.nombre}</h2>
            <div className="bg-surface border border-line rounded-[18px] px-8 py-7">
              <TextoLegal texto={d.texto} />
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}
