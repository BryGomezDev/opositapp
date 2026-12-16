import Link from "next/link"
import constituciones from "@/lib/data/constitucion.json"
import normas from "@/lib/data/temario.json"
import cuestionarios from "@/lib/data/cuestionarios.json"
import ProgressStats from "./components/ProgressStats"
import type { Articulo, Norma, Cuestionario } from "@/lib/types"

const totalPreguntas = (constituciones as Articulo[]).reduce((n, a) => n + a.preguntas.length, 0)

const MODES = [
  { href: "/constitucion", label: "Constitución", desc: `${totalPreguntas} preguntas tipo test`, emoji: "📜", color: "blue" },
  { href: "/temario", label: "Temario", desc: `${(normas as Norma[]).length} normas con resumen`, emoji: "📚", color: "green" },
  { href: "/simulacros", label: "Simulacros", desc: `${(cuestionarios as Cuestionario[]).length} exámenes reales`, emoji: "⏱️", color: "purple" },
]

export default function Home() {
  return (
    <main className="max-w-3xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-2">Oposición C1</h1>
      <p className="text-gray-500 mb-8">Administración — Comunidad de Madrid</p>

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Tu progreso</h2>
        <ProgressStats
          totalPreguntas={totalPreguntas}
          totalNormas={(normas as Norma[]).length}
          totalSimulacros={(cuestionarios as Cuestionario[]).length}
        />
      </section>

      <section>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Modos de estudio</h2>
        <div className="grid grid-cols-1 gap-4">
          {MODES.map(m => (
            <Link key={m.href} href={m.href}
              className="flex items-center gap-4 p-5 rounded-xl border border-gray-200 hover:border-gray-400 hover:bg-white transition-colors">
              <span className="text-3xl">{m.emoji}</span>
              <div>
                <div className="font-semibold">{m.label}</div>
                <div className="text-sm text-gray-500">{m.desc}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  )
}
