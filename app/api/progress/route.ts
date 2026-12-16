import { createHash } from "node:crypto"
import { Redis } from "@upstash/redis"
import type { Progress } from "@/lib/types"

export const dynamic = "force-dynamic"

type Stored = { updatedAt: number; progress: Progress }

function getRedis() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new Error("Redis env vars not set")
  return new Redis({ url, token })
}

function validateCode(code: string | null): code is string {
  if (!code) return false
  const allowed = (process.env.PROGRESS_CODES ?? "").split(",").map(s => s.trim()).filter(Boolean)
  return allowed.includes(code)
}

function redisKey(code: string) {
  return "progress:" + createHash("sha256").update(code).digest("hex")
}

function isValidBody(body: unknown): body is Stored {
  if (!body || typeof body !== "object") return false
  const b = body as Record<string, unknown>
  if (typeof b.updatedAt !== "number") return false
  if (!b.progress || typeof b.progress !== "object") return false
  const p = b.progress as Record<string, unknown>
  return "constitucion" in p && "temario" in p && "simulacros" in p
}

export async function GET(req: Request) {
  const code = req.headers.get("x-sync-code")
  if (!validateCode(code)) return Response.json(null, { status: 401 })

  const redis = getRedis()
  const data = await redis.get<Stored>(redisKey(code))
  return Response.json(data ?? null)
}

export async function PUT(req: Request) {
  const code = req.headers.get("x-sync-code")
  if (!validateCode(code)) return Response.json(null, { status: 401 })

  const cl = req.headers.get("content-length")
  if (cl && parseInt(cl) > 200_000) {
    return Response.json({ error: "Too large" }, { status: 413 })
  }

  let body: unknown
  try {
    const text = await req.text()
    if (text.length > 200_000) return Response.json({ error: "Too large" }, { status: 413 })
    body = JSON.parse(text)
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 })
  }

  if (!isValidBody(body)) {
    return Response.json({ error: "Bad request" }, { status: 400 })
  }

  const redis = getRedis()
  const key = redisKey(code)
  const existing = await redis.get<Stored>(key)

  if (existing && existing.updatedAt > body.updatedAt) {
    return Response.json(existing, { status: 409 })
  }

  await redis.set(key, body)
  return Response.json({ ok: true })
}
