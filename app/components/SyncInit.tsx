"use client"

import { useEffect } from "react"
import { getSyncCode, getProgress, getUpdatedAt, writeLocalProgress } from "@/lib/progress"
import type { Progress } from "@/lib/types"

export default function SyncInit() {
  useEffect(() => {
    const code = getSyncCode()
    if (!code) return

    async function sync() {
      const res = await fetch("/api/progress", { headers: { "x-sync-code": code! } })
      if (!res.ok) return

      const data: { updatedAt: number; progress: Progress } | null = await res.json()
      const localUpdatedAt = getUpdatedAt()

      if (!data) {
        const p = getProgress()
        await fetch("/api/progress", {
          method: "PUT",
          headers: { "x-sync-code": code!, "content-type": "application/json" },
          body: JSON.stringify({ updatedAt: localUpdatedAt || Date.now(), progress: p }),
        })
      } else if (data.updatedAt > localUpdatedAt) {
        writeLocalProgress(data.progress, data.updatedAt)
        location.reload()
      } else if (data.updatedAt < localUpdatedAt) {
        const p = getProgress()
        await fetch("/api/progress", {
          method: "PUT",
          headers: { "x-sync-code": code!, "content-type": "application/json" },
          body: JSON.stringify({ updatedAt: localUpdatedAt, progress: p }),
        })
      }
      // iguales: sin acción
    }

    sync().catch(() => {})

    const onVisible = () => { if (document.visibilityState === "visible") sync().catch(() => {}) }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [])

  return null
}
