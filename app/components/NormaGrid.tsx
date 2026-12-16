"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { getProgress } from "@/lib/progress"
import type { Norma } from "@/lib/types"

export default function NormaGrid({ normas }: { normas: Norma[] }) {
  const [estudiadas, setEstudiadas] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState("")

  useEffect(() => { setEstudiadas(new Set(getProgress().temario.estudiadas)) }, [])

  const filtered = query.trim()
    ? normas.filter(n => n.titulo.toLowerCase().includes(query.toLowerCase()))
    : normas

  return (
    <div className="flex flex-col gap-6">
      {/* Header row: title+subtitle | search */}
      <div className="flex justify-between items-end gap-4 flex-wrap">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-serif font-bold text-[34px] leading-[1.15] text-ink">Temario</h1>
          <p className="text-[16px] text-ink-soft">
            {normas.length} normas · {estudiadas.size} estudiadas
          </p>
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-soft">
          Buscar norma
          <input
            type="search"
            placeholder="Ley 39/2015, Gobierno…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-[280px] min-h-11 px-3.5 rounded-[10px] border border-line-strong bg-surface text-[15px] text-ink placeholder:text-ink-faint focus:outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3.5">
        {filtered.map(n => (
          <Link key={n.slug} href={`/temario/${n.slug}`}
            className="bg-surface border border-line rounded-[14px] px-5 py-[18px] flex flex-col gap-2 min-h-[120px] hover:border-line-strong transition-colors">
            <span className="flex justify-between items-center">
              <span className="text-[13px] font-semibold text-temario">§ {n.seccion}</span>
              {estudiadas.has(n.slug) && (
                <span className="text-xs font-semibold text-ok bg-ok-soft px-2.5 py-0.5 rounded-full">✓ Estudiada</span>
              )}
            </span>
            <span className="text-[15px] leading-[1.45] font-medium text-ink">{n.titulo}</span>
          </Link>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-full text-ink-soft text-sm py-8 text-center">Sin resultados para «{query}»</p>
        )}
      </div>
    </div>
  )
}
