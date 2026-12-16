"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import {
  getSyncCode, getSyncName, setSyncCode, clearSyncCode,
  getProgress, getUpdatedAt, resetProgress,
} from "@/lib/progress"

export default function SincronizarPage() {
  const [linked, setLinked] = useState(false)
  const [displayName, setDisplayName] = useState("")
  const [lastSync, setLastSync] = useState<number>(0)
  const [name, setName] = useState("")
  const [pin, setPin] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    const code = getSyncCode()
    setLinked(!!code)
    setDisplayName(getSyncName())
    setLastSync(getUpdatedAt())
  }, [])

  async function handleVincular() {
    const trimmedName = name.trim()
    const trimmedPin = pin.trim()
    if (!trimmedName || trimmedPin.length !== 6) return
    const combined = `${trimmedName}:${trimmedPin}`
    setError(null)
    setLinking(true)
    try {
      const res = await fetch("/api/progress", { headers: { "x-sync-code": combined } })
      if (res.status === 401) { setError("Nombre o código incorrecto"); return }
      if (!res.ok) { setError("Error de red, inténtalo de nuevo"); return }

      const data: { updatedAt: number; progress: unknown } | null = await res.json()
      const localUpdatedAt = getUpdatedAt()

      setSyncCode(combined)
      setLinked(true)
      setDisplayName(trimmedName)
      setName("")
      setPin("")

      if (!data || localUpdatedAt >= (data?.updatedAt ?? 0)) {
        const p = getProgress()
        const now = localUpdatedAt || Date.now()
        await fetch("/api/progress", {
          method: "PUT",
          headers: { "x-sync-code": combined, "content-type": "application/json" },
          body: JSON.stringify({ updatedAt: now, progress: p }),
        })
        setLastSync(now)
      } else {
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
    setLinked(false)
    setDisplayName("")
  }

  async function handleReset() {
    resetProgress()
    setLastSync(0)
    setConfirmReset(false)
    // Si hay código vinculado, sube el progreso vacío al servidor
    const code = getSyncCode()
    if (code) {
      await fetch("/api/progress", {
        method: "PUT",
        headers: { "x-sync-code": code, "content-type": "application/json" },
        body: JSON.stringify({ updatedAt: Date.now(), progress: { constitucion: { respondidas: {}, falladas: [] }, temario: { estudiadas: [] }, simulacros: { resultados: {} } } }),
      }).catch(() => {})
    }
  }

  return (
    <main className="max-w-[880px] mx-auto px-6 py-14 flex flex-col gap-10">
      <header className="flex flex-col gap-1.5">
        <Link href="/" className="text-[15px] font-medium text-ink-soft hover:text-ink">← Inicio</Link>
        <h1 className="font-serif font-bold text-[36px] leading-[1.15] text-ink mt-3">Sincronizar progreso</h1>
        <p className="text-[16px] text-ink-soft">Tu progreso se guarda en la nube y se sincroniza entre dispositivos.</p>
      </header>

      <section className="bg-surface border border-line rounded-2xl p-6 flex flex-col gap-5 max-w-[480px]">
        {linked ? (
          <>
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-ok-soft text-ok flex items-center justify-center shrink-0">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 8l3.5 3.5L13 4.5"/>
                </svg>
              </span>
              <div className="flex flex-col">
                <span className="text-[16px] font-semibold text-ink">Dispositivo vinculado</span>
                {displayName && <span className="text-[14px] text-ink-soft">{displayName}</span>}
              </div>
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
              Introduce tu nombre y el código de 6 dígitos que te han asignado.
            </p>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-ink-soft">Nombre</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => { setName(e.target.value); setError(null) }}
                  onKeyDown={e => e.key === "Enter" && handleVincular()}
                  placeholder="Tu nombre"
                  className="w-full h-12 px-4 rounded-xl border border-line bg-paper text-ink text-[15px] placeholder:text-ink-faint focus:outline-none focus:border-primary transition-colors"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-ink-soft">Código (6 dígitos)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={e => { setPin(e.target.value.replace(/\D/g, "")); setError(null) }}
                  onKeyDown={e => e.key === "Enter" && handleVincular()}
                  placeholder="000000"
                  className="w-full h-12 px-4 rounded-xl border border-line bg-paper text-ink text-[15px] placeholder:text-ink-faint focus:outline-none focus:border-primary transition-colors font-mono tracking-[.2em]"
                  autoComplete="off"
                />
              </div>

              {error && <p className="text-[14px] text-error font-medium">{error}</p>}

              <button
                onClick={handleVincular}
                disabled={!name.trim() || pin.length !== 6 || linking}
                className="h-12 px-6 bg-primary text-white rounded-xl font-semibold text-[15px] hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {linking ? "Verificando…" : "Vincular este dispositivo"}
              </button>
            </div>
          </>
        )}
      </section>

      {/* Borrar progreso */}
      <section className="max-w-[480px] flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-ink-faint">Zona de peligro</h2>
        <div className="bg-surface border border-line rounded-2xl p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[15px] font-medium text-ink">Borrar todo el progreso</span>
            <span className="text-[14px] text-ink-soft">Elimina preguntas respondidas, normas estudiadas y resultados de simulacros. No se puede deshacer.</span>
          </div>
          {confirmReset ? (
            <div className="flex flex-col gap-2.5">
              <p className="text-[14px] font-medium text-error">¿Seguro? Esta acción borrará todo tu progreso{linked ? " en este dispositivo y en la nube" : ""}.</p>
              <div className="flex gap-2.5">
                <button
                  onClick={handleReset}
                  className="h-10 px-5 bg-error text-white rounded-xl font-semibold text-[14px] hover:opacity-90 transition-opacity"
                >
                  Sí, borrar todo
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="h-10 px-5 border border-line-strong rounded-xl text-[14px] font-medium text-ink hover:border-line transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="self-start h-10 px-5 border border-error/40 text-error rounded-xl text-[14px] font-medium hover:bg-error-soft transition-colors"
            >
              Borrar progreso
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
