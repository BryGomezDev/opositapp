"use client"

import { useEffect } from "react"
import { getSyncCode, getProgress, getUpdatedAt, writeLocalProgress } from "@/lib/progress"
import type { Progress } from "@/lib/types"

const RELOAD_FLAG = "oposicion-sync-reloaded"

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
        if (!sessionStorage.getItem(RELOAD_FLAG)) {
          sessionStorage.setItem(RELOAD_FLAG, "1")
          location.reload()
        }
      } else {
        const p = getProgress()
        await fetch("/api/progress", {
          method: "PUT",
          headers: { "x-sync-code": code!, "content-type": "application/json" },
          body: JSON.stringify({ updatedAt: localUpdatedAt, progress: p }),
        })
      }
    }

    sync().catch(() => {})
  }, [])

  return null
}
