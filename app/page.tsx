import Link from "next/link"
import constituciones from "@/lib/data/constitucion.json"
import normas from "@/lib/data/temario.json"
import cuestionarios from "@/lib/data/cuestionarios.json"
import ProgressStats from "./components/ProgressStats"
import type { Articulo, Norma, Cuestionario } from "@/lib/types"

const totalPreguntas = (constituciones as Articulo[]).reduce((n, a) => n + a.preguntas.length, 0)

const MODES = [
  {
    href: "/constitucion",
    label: "Test de Constitución",
    desc: `${totalPreguntas} preguntas tipo test, en orden aleatorio`,
    action: "Continuar →",
    color: "primary" as const,
    icon: (
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>
      </svg>
    ),
  },
  {
    href: "/temario",
    label: "Temario",
    desc: `${(normas as Norma[]).length} normas con resumen y regla mnemotécnica`,
    action: "Abrir →",
    color: "temario" as const,
    icon: (
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>
      </svg>
    ),
  },
  {
    href: "/simulacros",
    label: "Simulacros",
    desc: `${(cuestionarios as Cuestionario[]).length} exámenes reales de convocatorias anteriores`,
    action: "Ver →",
    color: "simulacro" as const,
    icon: (
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/>
      </svg>
    ),
  },
]

const iconBg: Record<string, string> = {
  primary: "bg-primary-soft text-primary",
  temario: "bg-temario-soft text-temario",
  simulacro: "bg-simulacro-soft text-simulacro",
}
const actionColor: Record<string, string> = {
  primary: "text-primary",
  temario: "text-temario",
  simulacro: "text-simulacro",
}

export default function Home() {
  return (
    <main className="max-w-[880px] mx-auto px-6 py-14 flex flex-col gap-10">
      <header className="flex flex-col gap-1.5">
        <h1 className="font-serif font-bold text-[40px] leading-[1.15] text-ink">OpositApp</h1>
        <p className="text-[17px] text-ink-soft">Cuerpo Administrativo · Comunidad de Madrid</p>
      </header>

      <section className="flex flex-col gap-3.5">
        <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-ink-faint">Tu progreso</h2>
        <ProgressStats
          totalPreguntas={totalPreguntas}
          totalNormas={(normas as Norma[]).length}
          totalSimulacros={(cuestionarios as Cuestionario[]).length}
        />
      </section>

      <section className="flex flex-col gap-3.5">
        <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-ink-faint">Modos de estudio</h2>
        <div className="flex flex-col gap-3">
          {MODES.map(m => (
            <Link key={m.href} href={m.href}
              className="bg-surface border border-line rounded-2xl p-5 flex items-center gap-[18px] hover:border-line-strong transition-colors">
              <span className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${iconBg[m.color]}`}>
                {m.icon}
              </span>
              <span className="flex flex-col gap-0.5 flex-1 min-w-0">
                <b className="text-[17px] text-ink">{m.label}</b>
                <span className="text-[15px] text-ink-soft">{m.desc}</span>
              </span>
              <span className={`text-[15px] font-semibold shrink-0 ${actionColor[m.color]}`}>{m.action}</span>
            </Link>
          ))}
        </div>
      </section>
      <div className="flex justify-end">
        <Link href="/sincronizar"
          className="text-[14px] font-medium text-ink-faint hover:text-ink-soft transition-colors">
          Sincronizar progreso →
        </Link>
      </div>
    </main>
  )
}
