"use client"

import { Fragment, useState, useEffect } from "react"
import { updateProgress, getProgress } from "@/lib/progress"
import type { Cuestionario, Letra } from "@/lib/types"

type Props = { cuestionario: Cuestionario }
type Filter = "all" | "wrong-blank" | "wrong"

export default function SimulacroPractice({ cuestionario }: Props) {
  const [loaded, setLoaded] = useState(false)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [revisar, setRevisar] = useState<Set<number>>(new Set())
  const [submitted, setSubmitted] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    const enc = getProgress().enCurso?.simulacros?.[cuestionario.id]
    if (enc && enc.modo === "examen") {
      const restored: Record<number, string> = {}
      for (const [k, v] of Object.entries(enc.respuestas)) {
        if (v !== null) restored[Number(k)] = v
      }
      setAnswers(restored)
      setRevisar(new Set(enc.revisar))
    }
    setLoaded(true)
  }, [cuestionario.id])

  const saveEnCurso = (nextAnswers: Record<number, string>, nextRevisar: Set<number>) => {
    updateProgress(p => ({
      ...p,
      enCurso: {
        ...p.enCurso,
        simulacros: {
          ...p.enCurso?.simulacros,
          [cuestionario.id]: {
            modo: "examen" as const,
            idx: 0,
            respuestas: nextAnswers as Record<number, Letra>,
            revisar: Array.from(nextRevisar),
          },
        },
      },
    }))
  }

  const toggleAnswer = (num: number, opt: string) => {
    if (submitted) return
    let next: Record<number, string>
    if (answers[num] === opt) {
      next = { ...answers }
      delete next[num]
    } else {
      next = { ...answers, [num]: opt }
    }
    setAnswers(next)
    saveEnCurso(next, revisar)
  }

  const toggleRevisar = (num: number) => {
    const next = new Set(revisar)
    if (next.has(num)) next.delete(num); else next.add(num)
    setRevisar(next)
    saveEnCurso(answers, next)
  }

  const handleSubmit = () => {
    const unanswered = cuestionario.preguntas.filter(q => !answers[q.num]).length
    if (unanswered > 0) { setConfirmOpen(true); return }
    doSubmit()
  }

  const doSubmit = () => {
    setConfirmOpen(false)
    setSubmitted(true)
    const aciertos = cuestionario.preguntas.filter(q => answers[q.num] === q.correcta).length
    updateProgress(p => {
      const restSims = Object.fromEntries(Object.entries(p.enCurso?.simulacros ?? {}).filter(([k]) => k !== cuestionario.id))
      return {
        ...p,
        simulacros: {
          resultados: {
            ...p.simulacros.resultados,
            [cuestionario.id]: {
              fecha: new Date().toISOString().slice(0, 10),
              aciertos,
              total: cuestionario.preguntas.length,
            },
          },
        },
        enCurso: { ...p.enCurso, simulacros: restSims },
      }
    })
  }

  if (!loaded) return <div className="h-24 animate-pulse bg-line rounded-2xl m-6" />

  if (submitted) {
    return <ResultView cuestionario={cuestionario} answers={answers} />
  }

  const total = cuestionario.preguntas.length
  const answered = cuestionario.preguntas.filter(q => answers[q.num]).length
  const toRevisar = revisar.size
  const pct = Math.round((answered / total) * 100)

  const firstOfSupuesto = new Map<"I" | "II", number>()
  for (const q of cuestionario.preguntas) {
    if (q.supuesto && !firstOfSupuesto.has(q.supuesto)) firstOfSupuesto.set(q.supuesto, q.num)
  }

  return (
    <>
      {/* Full-width sticky bar */}
      <div className="sticky top-0 z-10 w-full bg-surface border-b border-line">
        <div className="max-w-[1120px] mx-auto px-6 py-3 flex items-center gap-4 flex-wrap">
          <a href="/simulacros" className="text-[15px] font-medium text-ink-soft hover:text-ink shrink-0">← Simulacros</a>
          <div className="flex-1 min-w-[220px] flex flex-col gap-1.5">
            <div className="flex justify-between tabular-nums">
              <span className="text-[14px] text-ink-soft">
                <b className="text-ink">{answered}</b> de {total} respondidas
                {toRevisar > 0 && <> · <b className="text-memo">{toRevisar}</b> a revisar</>}
              </span>
              <span className="text-xs text-ink-faint">Tu avance se guarda solo</span>
            </div>
            <div className="h-1.5 rounded-full bg-line">
              <div className="h-1.5 rounded-full bg-simulacro transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <button onClick={handleSubmit}
            className="min-h-11 px-5 bg-simulacro text-white rounded-[10px] font-semibold text-[15px] hover:opacity-90 transition-opacity shrink-0">
            Entregar examen
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-[1120px] mx-auto px-6 py-8 flex gap-6 items-start flex-wrap lg:flex-nowrap">
        {/* Main column */}
        <div className="flex-[999_1_560px] min-w-0 flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 className="font-serif font-bold text-[30px] text-ink">{cuestionario.convocatoria} — Modelo {cuestionario.modelo}</h1>
            <span className="text-[15px] text-ink-soft">{cuestionario.fecha} · {total} preguntas · la corrección aparece al entregar</span>
          </div>

          {cuestionario.preguntas.map(q => {
            const isFirst = q.supuesto && firstOfSupuesto.get(q.supuesto) === q.num
            return (
            <Fragment key={q.num}>
            {isFirst && (
              <details id={`p-${q.num}`} className="bg-surface border border-line rounded-[18px] p-5 scroll-mt-[90px]" open>
                <summary className="text-[14px] font-semibold text-simulacro cursor-pointer select-none">
                  Caso práctico {q.supuesto}
                </summary>
                <p className="mt-3 text-[15px] leading-[1.6] text-ink whitespace-pre-line">
                  {cuestionario.supuestos[q.supuesto!]}
                </p>
              </details>
            )}
            <div id={isFirst ? undefined : `p-${q.num}`}
              className={`bg-surface border rounded-[18px] p-6 flex flex-col gap-3.5 ${revisar.has(q.num) ? "border-[#C99A2E]" : "border-line"}`}>
              <div className="flex justify-between items-center gap-3">
                <span className="text-[14px] font-semibold text-simulacro">Pregunta {q.num}</span>
                <button onClick={() => toggleRevisar(q.num)}
                  className={`min-h-9 px-3 rounded-lg border text-[13px] font-medium transition-colors ${
                    revisar.has(q.num)
                      ? "bg-memo-soft border-[#C99A2E] text-memo"
                      : "bg-surface border-line-strong text-ink-soft hover:border-line"
                  }`}>
                  ⚑ {revisar.has(q.num) ? "A revisar" : "Revisar luego"}
                </button>
              </div>
              <p className="font-serif text-[19px] leading-[1.5] text-ink">{q.pregunta}</p>
              <div className="flex flex-col gap-2">
                {(["A", "B", "C", "D"] as const).map(opt => (
                  <button key={opt} onClick={() => toggleAnswer(q.num, opt)}
                    className={`text-left min-h-[52px] px-4 py-3 rounded-xl border text-[16px]/[1.45] transition-colors flex gap-3 ${
                      answers[q.num] === opt
                        ? "border-2 border-primary bg-primary-soft text-ink font-medium"
                        : "border-line bg-surface text-ink hover:border-line-strong"
                    }`}>
                    <b className={answers[q.num] === opt ? "text-primary shrink-0" : "text-ink-faint shrink-0"}>{opt}</b>
                    <span className="flex-1">{q.opciones[opt]}</span>
                    {answers[q.num] === opt && (
                      <span className="text-[13px] font-semibold text-primary whitespace-nowrap">Marcada</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            </Fragment>
            )
          })}

          <div className="flex justify-end mt-3">
            <button onClick={handleSubmit}
              className="min-h-12 px-6 bg-simulacro text-white rounded-xl font-semibold text-[15px] hover:opacity-90 transition-opacity">
              Entregar examen
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <aside className="hidden lg:flex flex-[1_1_300px] flex-col gap-3.5 sticky top-[88px] bg-surface border border-line rounded-[18px] p-5">
          <b className="text-[15px] text-ink">Ir a la pregunta</b>
          <div className="flex gap-3.5 flex-wrap text-[12px] text-ink-soft">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-primary inline-block" />Respondida
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-memo-soft border border-[#C99A2E] inline-block" />A revisar
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm border border-line-strong inline-block" />En blanco
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5 max-h-[520px] overflow-y-auto">
            {cuestionario.preguntas.map(q => {
              const isAnswered = !!answers[q.num]
              const isRevisar = revisar.has(q.num)
              return (
                <a key={q.num} href={`#p-${q.num}`}
                  className={`h-10 rounded-lg flex items-center justify-center text-[13px] font-medium transition-colors ${
                    isRevisar
                      ? "bg-memo-soft border border-[#C99A2E] text-memo"
                      : isAnswered
                      ? "bg-primary text-white"
                      : "border border-line-strong bg-surface text-ink-soft hover:border-primary hover:text-primary"
                  }`}>
                  {q.num}
                </a>
              )
            })}
          </div>
        </aside>
      </div>

      {/* Confirm dialog */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
          <div className="bg-surface rounded-2xl border border-line p-6 max-w-sm w-full shadow-xl">
            <h2 className="font-semibold text-ink text-[17px] mb-2">¿Entregar con preguntas en blanco?</h2>
            <p className="text-[15px] text-ink-soft mb-6">
              {cuestionario.preguntas.filter(q => !answers[q.num]).length} preguntas sin responder. Las preguntas en blanco cuentan como incorrectas.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmOpen(false)}
                className="flex-1 min-h-11 bg-surface border border-line-strong rounded-xl text-[15px] font-medium text-ink hover:border-line transition-colors">
                Revisar
              </button>
              <button onClick={doSubmit}
                className="flex-1 min-h-11 bg-simulacro text-white rounded-xl text-[15px] font-semibold hover:opacity-90 transition-opacity">
                Entregar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function ResultView({ cuestionario, answers }: { cuestionario: Cuestionario; answers: Record<number, string> }) {
  const [filter, setFilter] = useState<Filter>("wrong-blank")
  const total = cuestionario.preguntas.length
  const aciertos = cuestionario.preguntas.filter(q => answers[q.num] === q.correcta).length
  const fallos = cuestionario.preguntas.filter(q => answers[q.num] && answers[q.num] !== q.correcta).length
  const enBlanco = total - aciertos - fallos
  const nota = Math.round((aciertos / total) * 10 * 10) / 10

  const filtered = cuestionario.preguntas.filter(q => {
    if (filter === "all") return true
    if (filter === "wrong-blank") return answers[q.num] !== q.correcta
    return answers[q.num] && answers[q.num] !== q.correcta
  })

  const counts = { all: total, "wrong-blank": fallos + enBlanco, wrong: fallos }

  return (
    <div className="max-w-[880px] mx-auto px-6 py-12 flex flex-col gap-6">
      <a href="/simulacros" className="text-[15px] font-medium text-ink-soft hover:text-ink">← Simulacros</a>

      <div className="flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold text-simulacro">
          {cuestionario.convocatoria} — Modelo {cuestionario.modelo} · entregado
        </span>
        <h1 className="font-serif font-bold text-[34px] text-ink">Resultado</h1>
      </div>

      {/* Score card */}
      <div className="bg-surface border border-line rounded-[18px] px-7 py-6 flex gap-7 items-center flex-wrap">
        <div className="flex flex-col gap-0.5 min-w-[140px]">
          <span className="text-[13px] font-semibold uppercase tracking-[.08em] text-ink-faint">Nota</span>
          <span className="text-[56px] font-semibold leading-none text-simulacro tabular-nums">{nota}</span>
          <span className="text-[13px] text-ink-soft">sobre 10</span>
        </div>
        <div className="flex-1 min-w-[280px] flex flex-col gap-2.5">
          {/* Stacked bar */}
          <div className="flex h-3.5 rounded-full overflow-hidden">
            {aciertos > 0 && <div className="bg-ok transition-all" style={{ width: `${(aciertos / total) * 100}%` }} />}
            {fallos > 0 && <div className="bg-error transition-all" style={{ width: `${(fallos / total) * 100}%` }} />}
            {enBlanco > 0 && <div className="bg-line-strong transition-all" style={{ width: `${(enBlanco / total) * 100}%` }} />}
          </div>
          <div className="flex gap-5 flex-wrap text-[15px] tabular-nums">
            <span><b className="text-ok">{aciertos}</b> aciertos</span>
            <span><b className="text-error">{fallos}</b> fallos</span>
            <span><b className="text-ink-soft">{enBlanco}</b> en blanco</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {([
          { key: "all", label: "Todas" },
          { key: "wrong-blank", label: "Falladas y en blanco" },
          { key: "wrong", label: "Solo falladas" },
        ] as const).map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`min-h-11 px-4 rounded-full text-[14px] transition-colors ${
              filter === f.key
                ? "bg-ink text-surface font-semibold border-0"
                : "bg-surface border border-line-strong text-ink font-medium hover:border-line"
            }`}>
            {f.label} ({counts[f.key]})
          </button>
        ))}
      </div>

      {/* Question review */}
      <div className="flex flex-col gap-3">
        {filtered.map(q => {
          const userAns = answers[q.num]
          const isCorrect = userAns === q.correcta
          const isBlank = !userAns
          return (
            <div key={q.num} className="bg-surface border border-line rounded-[14px] px-[22px] py-5 flex flex-col gap-3">
              <span className="text-[13px] font-semibold text-ink-soft">Pregunta {q.num}</span>
              <p className="font-serif text-[17px] leading-[1.55] text-ink">{q.pregunta}</p>
              <div className="flex flex-col gap-2 text-[15px] leading-[1.45]">
                {isBlank ? (
                  <div className="px-3.5 py-2.5 rounded-[10px] bg-paper text-ink-soft flex gap-2.5">
                    <b className="whitespace-nowrap">○ En blanco</b>
                  </div>
                ) : !isCorrect ? (
                  <div className="px-3.5 py-2.5 rounded-[10px] bg-error-soft text-[#4A1A10] flex gap-2.5">
                    <b className="text-error whitespace-nowrap">✗ Tu respuesta</b>
                    <span>{userAns}) {q.opciones[userAns as "A"|"B"|"C"|"D"]}</span>
                  </div>
                ) : null}
                <div className="px-3.5 py-2.5 rounded-[10px] bg-ok-soft text-[#14301F] flex gap-2.5">
                  <b className="text-ok whitespace-nowrap">✓ Correcta</b>
                  <span>{q.correcta}) {q.opciones[q.correcta]}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Bottom actions */}
      <div className="flex justify-end gap-3 flex-wrap">
        <a href="/simulacros"
          className="min-h-12 flex items-center px-5 rounded-xl border border-line-strong bg-surface text-ink text-[15px] font-medium hover:border-line transition-colors">
          Volver a simulacros
        </a>
        <a href={`/simulacros/${cuestionario.id}`}
          className="min-h-12 flex items-center px-[22px] rounded-xl bg-simulacro text-white text-[15px] font-semibold hover:opacity-90 transition-opacity">
          Repetir simulacro
        </a>
      </div>
    </div>
  )
}
