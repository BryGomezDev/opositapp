"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import {
  getSyncCode, setSyncCode, clearSyncCode,
  getProgress, getUpdatedAt,
} from "@/lib/progress"

export default function SincronizarPage() {
  const [code, setCode] = useState<string | null>(null)
  const [lastSync, setLastSync] = useState<number>(0)
  const [input, setInput] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)

  useEffect(() => {
    setCode(getSyncCode())
    setLastSync(getUpdatedAt())
  }, [])

  async function handleVincular() {
    const trimmed = input.trim()
    if (!trimmed) return
    setError(null)
    setLinking(true)
    try {
      const res = await fetch("/api/progress", { headers: { "x-sync-code": trimmed } })
      if (res.status === 401) { setError("Código no válido"); return }
      if (!res.ok) { setError("Error de red, inténtalo de nuevo"); return }

      const data: { updatedAt: number; progress: unknown } | null = await res.json()
      const localUpdatedAt = getUpdatedAt()

      setSyncCode(trimmed)
      setCode(trimmed)
      setInput("")

      if (!data || localUpdatedAt >= (data?.updatedAt ?? 0)) {
        // push local to server
        const p = getProgress()
        const now = localUpdatedAt || Date.now()
        await fetch("/api/progress", {
          method: "PUT",
          headers: { "x-sync-code": trimmed, "content-type": "application/json" },
          body: JSON.stringify({ updatedAt: now, progress: p }),
        })
        setLastSync(now)
      } else {
        // server is newer → take server data and reload
        localStorage.setItem("oposicion-progress", JSON.stringify(data.progress))
        localStorage.setItem("oposicion-progress-updatedAt", String(data.updatedAt))
        location.reload()
      }
    } finally {
      setLinking(false)
    }
  }

  function handleDesvincular() {
    clearSyncCode()
    setCode(null)
  }

  return (
    <main className="max-w-[880px] mx-auto px-6 py-14 flex flex-col gap-10">
      <header className="flex flex-col gap-1.5">
        <Link href="/" className="text-[15px] font-medium text-ink-soft hover:text-ink">← Inicio</Link>
        <h1 className="font-serif font-bold text-[36px] leading-[1.15] text-ink mt-3">Sincronizar progreso</h1>
        <p className="text-[16px] text-ink-soft">Tu progreso se sincroniza entre dispositivos con un código personal.</p>
      </header>

      <section className="bg-surface border border-line rounded-2xl p-6 flex flex-col gap-5 max-w-[480px]">
        {code ? (
          <>
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-ok-soft text-ok flex items-center justify-center shrink-0">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 8l3.5 3.5L13 4.5"/>
                </svg>
              </span>
              <span className="text-[16px] font-semibold text-ink">Dispositivo vinculado</span>
            </div>

            {lastSync > 0 && (
              <p className="text-[14px] text-ink-soft">
                Última sincronización: {new Date(lastSync).toLocaleString("es-ES")}
              </p>
            )}

            <button
              onClick={handleDesvincular}
              className="self-start min-h-10 flex items-center px-4 rounded-xl border border-line-strong bg-surface text-ink-soft text-[14px] font-medium hover:border-line hover:text-ink transition-colors"
            >
              Desvincular este dispositivo
            </button>
          </>
        ) : (
          <>
            <p className="text-[15px] text-ink-soft leading-[1.6]">
              Pega el código que se te asignó. Es el mismo en todos tus dispositivos.
            </p>

            <div className="flex flex-col gap-2.5">
              <input
                type="text"
                value={input}
                onChange={e => { setInput(e.target.value); setError(null) }}
                onKeyDown={e => e.key === "Enter" && handleVincular()}
                placeholder="Pega tu código aquí"
                className="w-full h-12 px-4 rounded-xl border border-line bg-paper text-ink text-[15px] placeholder:text-ink-faint focus:outline-none focus:border-primary transition-colors font-mono"
                autoComplete="off"
                spellCheck={false}
              />
              {error && (
                <p className="text-[14px] text-error font-medium">{error}</p>
              )}
              <button
                onClick={handleVincular}
                disabled={!input.trim() || linking}
                className="h-12 px-6 bg-primary text-white rounded-xl font-semibold text-[15px] hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {linking ? "Verificando…" : "Vincular este dispositivo"}
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  )
}
