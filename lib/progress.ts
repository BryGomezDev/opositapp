"use client"

import type { Progress, SimulacroEnCurso } from "./types"

const KEY = "oposicion-progress"
const UPDATED_AT_KEY = "oposicion-progress-updatedAt"
const SYNC_CODE_KEY = "oposicion-sync-code"

const DEFAULT: Progress = {
  constitucion: { respondidas: {}, falladas: [] },
  temario: { estudiadas: [] },
  simulacros: { resultados: {} },
}

// Claves namespaciadas por usuario: cada persona tiene su propio slot
function progressKey() {
  const code = typeof window !== "undefined" ? localStorage.getItem(SYNC_CODE_KEY) : null
  return code ? `${KEY}:${code}` : KEY
}
function updatedAtKey() {
  const code = typeof window !== "undefined" ? localStorage.getItem(SYNC_CODE_KEY) : null
  return code ? `${UPDATED_AT_KEY}:${code}` : UPDATED_AT_KEY
}

// ── localStorage helpers ──────────────────────────────────────────────────────

function migrateProgress(p: Progress): Progress {
  const sims = p.enCurso?.simulacros
  if (!sims) return p
  let changed = false
  const next: Record<string, SimulacroEnCurso> = {}
  for (const [id, raw] of Object.entries(sims)) {
    const legacy = raw as Record<string, unknown>
    if (legacy.modo === "practica" || legacy.modo === "examen") {
      const modo = legacy.modo as "practica" | "examen"
      next[id] = {
        [modo]: {
          idx: (legacy.idx as number) ?? 0,
          respuestas: (legacy.respuestas as Record<number, null | string>) ?? {},
          revisar: (legacy.revisar as number[]) ?? [],
        },
      }
      changed = true
    } else {
      next[id] = raw as SimulacroEnCurso
    }
  }
  if (!changed) return p
  return { ...p, enCurso: { ...p.enCurso, simulacros: next } }
}

export function getProgress(): Progress {
  if (typeof window === "undefined") return structuredClone(DEFAULT)
  try {
    const raw = localStorage.getItem(progressKey())
    if (!raw) return structuredClone(DEFAULT)
    return migrateProgress({ ...structuredClone(DEFAULT), ...JSON.parse(raw) })
  } catch {
    return structuredClone(DEFAULT)
  }
}

export function getUpdatedAt(): number {
  if (typeof window === "undefined") return 0
  return Number(localStorage.getItem(updatedAtKey()) ?? 0)
}

// Escribe en local sin disparar sync (usado por SyncInit y el handler 409)
export function writeLocalProgress(p: Progress, updatedAt: number): void {
  if (typeof window === "undefined") return
  localStorage.setItem(progressKey(), JSON.stringify(p))
  localStorage.setItem(updatedAtKey(), String(updatedAt))
}

export function getSyncCode(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem(SYNC_CODE_KEY)
}

export function getSyncName(): string {
  const code = getSyncCode()
  if (!code) return ""
  return code.split(":")[0] ?? ""
}

export function setSyncCode(code: string): void {
  if (typeof window === "undefined") return
  localStorage.setItem(SYNC_CODE_KEY, code)
}

export function clearSyncCode(): void {
  if (typeof window === "undefined") return
  localStorage.removeItem(SYNC_CODE_KEY)
}

// ── Sync to server ────────────────────────────────────────────────────────────

let debounceTimer: ReturnType<typeof setTimeout> | null = null
let pendingSync: { code: string; p: Progress; updatedAt: number } | null = null

async function doPut(code: string, p: Progress, updatedAt: number, keepalive = false) {
  try {
    const res = await fetch("/api/progress", {
      method: "PUT",
      headers: { "x-sync-code": code, "content-type": "application/json" },
      body: JSON.stringify({ updatedAt, progress: p }),
      keepalive,
    })
    if (res.status === 409) {
      const data = await res.json()
      writeLocalProgress(data.progress, data.updatedAt)
      location.reload()
    }
  } catch {
    // network failure — local is still valid, will retry on next save
  }
}

function schedulePut(code: string, p: Progress, updatedAt: number) {
  pendingSync = { code, p, updatedAt }
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    if (pendingSync) doPut(pendingSync.code, pendingSync.p, pendingSync.updatedAt)
    debounceTimer = null
    pendingSync = null
  }, 2000)
}

if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden" || !pendingSync) return
    if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null }
    doPut(pendingSync.code, pendingSync.p, pendingSync.updatedAt, true)
    pendingSync = null
  })
}

// ── Public API ────────────────────────────────────────────────────────────────

export function saveProgress(p: Progress): void {
  if (typeof window === "undefined") return
  const updatedAt = Date.now()
  writeLocalProgress(p, updatedAt)
  const code = getSyncCode()
  if (code) schedulePut(code, p, updatedAt)
}

export function updateProgress(updater: (p: Progress) => Progress): void {
  saveProgress(updater(getProgress()))
}

export function resetProgress(): void {
  saveProgress(structuredClone(DEFAULT))
}

// Limpia solo el slot anónimo (sin código) para que la vista quede vacía tras desvincular
export function clearAnonymousSlot(): void {
  if (typeof window === "undefined") return
  localStorage.removeItem(KEY)
  localStorage.removeItem(UPDATED_AT_KEY)
}
