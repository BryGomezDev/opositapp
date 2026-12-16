"use client"

import { useEffect } from "react"
import { getSyncCode, getProgress, getUpdatedAt } from "@/lib/progress"

const RELOAD_FLAG = "oposicion-sync-reloaded"

export default function SyncInit() {
  useEffect(() => {
    const code = getSyncCode()
    if (!code) return

    async function sync() {
      const res = await fetch("/api/progress", { headers: { "x-sync-code": code! } })
      if (!res.ok) return // 401 or network error — leave local as-is

      const data: { updatedAt: number; progress: unknown } | null = await res.json()
      const localUpdatedAt = getUpdatedAt()

      if (!data) {
        // Server empty → push local up
        const p = getProgress()
        await fetch("/api/progress", {
          method: "PUT",
          headers: { "x-sync-code": code!, "content-type": "application/json" },
          body: JSON.stringify({ updatedAt: localUpdatedAt || Date.now(), progress: p }),
        })
      } else if (data.updatedAt > localUpdatedAt) {
        // Server is newer → replace local and reload once per session
        localStorage.setItem("oposicion-progress", JSON.stringify(data.progress))
        localStorage.setItem("oposicion-progress-updatedAt", String(data.updatedAt))
        if (!sessionStorage.getItem(RELOAD_FLAG)) {
          sessionStorage.setItem(RELOAD_FLAG, "1")
          location.reload()
        }
      } else {
        // Local is newer → push to server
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
