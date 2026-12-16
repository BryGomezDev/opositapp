"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { getProgress } from "@/lib/progress"
import type { Norma } from "@/lib/types"

export default function NormaGrid({ normas }: { normas: Norma[] }) {
  const [estudiadas, setEstudiadas] = useState<Set<string>>(new Set())
  useEffect(() => { setEstudiadas(new Set(getProgress().temario.estudiadas)) }, [])

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {normas.map(n => (
        <Link key={n.slug} href={`/temario/${n.slug}`}
          className={`p-4 rounded-xl border transition-colors hover:border-gray-400 ${
            estudiadas.has(n.slug) ? "border-green-400 bg-green-50" : "border-gray-200 bg-white"
          }`}>
          <div className="text-xs text-gray-400 mb-1">§ {n.seccion}</div>
          <div className="font-medium text-sm">{n.titulo}</div>
          {estudiadas.has(n.slug) && <div className="text-xs text-green-600 mt-1">✓ Estudiada</div>}
        </Link>
      ))}
    </div>
  )
}
