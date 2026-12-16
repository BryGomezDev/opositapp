import { notFound } from "next/navigation"
import cuestionarios from "@/lib/data/cuestionarios.json"
import SimulacroPractice from "@/app/components/SimulacroPractice"
import type { Cuestionario } from "@/lib/types"

export function generateStaticParams() {
  return (cuestionarios as Cuestionario[]).map(c => ({ id: c.id }))
}

export default async function SimulacroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cuestionario = (cuestionarios as Cuestionario[]).find(c => c.id === id)
  if (!cuestionario) notFound()

  return <SimulacroPractice cuestionario={cuestionario} />
}
