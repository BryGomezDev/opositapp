"use client"

import type { Progress } from "./types"

const KEY = "oposicion-progress"

const DEFAULT: Progress = {
  constitucion: { respondidas: {}, falladas: [] },
  temario: { estudiadas: [] },
  simulacros: { resultados: {} },
}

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

export function saveProgress(p: Progress): void {
  if (typeof window === "undefined") return
  localStorage.setItem(KEY, JSON.stringify(p))
}

export function updateProgress(updater: (p: Progress) => Progress): void {
  saveProgress(updater(getProgress()))
}
