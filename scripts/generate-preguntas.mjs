import Anthropic from '@anthropic-ai/sdk'
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RAW_PATH = path.join(__dirname, '../lib/data/constitucion-raw.json')
const OUT_PATH = path.join(__dirname, '../lib/data/constitucion.json')
const ENV_PATH = path.join(__dirname, '../.env.local')

const envContent = fs.readFileSync(ENV_PATH, 'utf8')
const apiKey = envContent.match(/ANTHROPIC_API_KEY='([^']+)'/)?.[1]
assert(apiKey, 'ANTHROPIC_API_KEY not found in .env.local')

const client = new Anthropic({ apiKey })

const raw = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'))

// Load existing output for idempotency
let existing = []
if (fs.existsSync(OUT_PATH)) {
  try { existing = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8')) } catch {}
}
const done = new Set(existing.filter(a => a.preguntas.length > 0).map(a => a.num))
console.log(`Already done: ${done.size}/${raw.length} articles`)

// Merge: start from existing, fill in missing
const result = raw.map(a => existing.find(e => e.num === a.num) ?? { ...a })

async function generateBatch(articles) {
  const prompt = `Eres un preparador de oposiciones para Administración C1 (Comunidad de Madrid).
Genera exactamente 2 preguntas tipo test por artículo de la Constitución Española.
Cada pregunta tiene 4 opciones (A, B, C, D) y solo una correcta. Los distractores deben ser plausibles.

Responde SOLO con un JSON array sin markdown. Formato:
[{"articulo":1,"pregunta":"...","opciones":{"A":"...","B":"...","C":"...","D":"..."},"correcta":"A","explicacion":"..."}]

Artículos:
${articles.map(a => `Artículo ${a.num}. ${a.texto}`).join('\n\n')}`

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4000,
    messages: [{ role: 'user', content: prompt }],
  })

  const raw = response.content[0].text.replace(/```json\s*/g, '').replace(/```\s*/g, '')
  const jsonMatch = raw.match(/\[[\s\S]*\]/)
  assert(jsonMatch, `No JSON array in response: ${raw.slice(0, 200)}`)
  return JSON.parse(jsonMatch[0])
}

const BATCH_SIZE = 5
let saved = 0

for (let i = 0; i < raw.length; i += BATCH_SIZE) {
  const batch = raw.slice(i, i + BATCH_SIZE).filter(a => !done.has(a.num))
  if (batch.length === 0) continue

  console.log(`Generating questions for Art. ${batch[0].num}–${batch[batch.length - 1].num}...`)

  try {
    const questions = await generateBatch(batch)
    for (const q of questions) {
      const article = result.find(a => a.num === q.articulo)
      if (!article) continue
      article.preguntas.push({
        id: `const-${q.articulo}-${article.preguntas.length + 1}`,
        pregunta: q.pregunta,
        opciones: q.opciones,
        correcta: q.correcta,
        explicacion: q.explicacion,
      })
    }
    // Save incrementally after each batch with explicit sync
    const fd = fs.openSync(OUT_PATH, 'w')
    fs.writeSync(fd, JSON.stringify(result, null, 2))
    fs.fsyncSync(fd)
    fs.closeSync(fd)
    saved += batch.length
  } catch (err) {
    console.error(`Error on batch starting Art. ${batch[0].num}:`, err.message)
    // Save what we have so far with explicit sync
    const fd = fs.openSync(OUT_PATH, 'w')
    fs.writeSync(fd, JSON.stringify(result, null, 2))
    fs.fsyncSync(fd)
    fs.closeSync(fd)
  }
}

console.log(`✓ Generated questions for ${saved} new articles → ${OUT_PATH}`)
const totalQ = result.reduce((n, a) => n + a.preguntas.length, 0)
console.log(`✓ Total questions in output: ${totalQ}`)
assert(totalQ >= 100, `Expected >=100 questions, got ${totalQ}`)
console.log('✓ Self-check passed')
