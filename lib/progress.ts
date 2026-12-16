"use client"

import type { Progress } from "./types"

const KEY = "oposicion-progress"
const UPDATED_AT_KEY = "oposicion-progress-updatedAt"
const SYNC_CODE_KEY = "oposicion-sync-code"

const DEFAULT: Progress = {
  constitucion: { respondidas: {}, falladas: [] },
  temario: { estudiadas: [] },
  simulacros: { resultados: {} },
}

// ── localStorage helpers ──────────────────────────────────────────────────────

export function getProgress(): Progress {
  if (typeof window === "undefined") return structuredClone(DEFAULT)
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return structuredClone(DEFAULT)
    return { ...structuredClone(DEFAULT), ...JSON.parse(raw) }
  } catch {
    return structuredClone(DEFAULT)
  }
}

export function getUpdatedAt(): number {
  if (typeof window === "undefined") return 0
  return Number(localStorage.getItem(UPDATED_AT_KEY) ?? 0)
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
      localStorage.setItem(KEY, JSON.stringify(data.progress))
      localStorage.setItem(UPDATED_AT_KEY, String(data.updatedAt))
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

// Flush on page hide (uses keepalive so the request survives navigation)
if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden" || !pendingSync) return
    if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null }
    doPut(pendingSync.code, pendingSync.p, pendingSync.updatedAt, true)
    pendingSync = null
  })
}

// ── Public API (same sync surface as before) ──────────────────────────────────

export function saveProgress(p: Progress): void {
  if (typeof window === "undefined") return
  const updatedAt = Date.now()
  localStorage.setItem(KEY, JSON.stringify(p))
  localStorage.setItem(UPDATED_AT_KEY, String(updatedAt))
  const code = getSyncCode()
  if (code) schedulePut(code, p, updatedAt)
}

export function updateProgress(updater: (p: Progress) => Progress): void {
  saveProgress(updater(getProgress()))
}

export function resetProgress(): void {
  saveProgress(structuredClone(DEFAULT))
}
