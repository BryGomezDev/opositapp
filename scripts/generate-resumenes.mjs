import Anthropic from '@anthropic-ai/sdk'
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RAW_PATH = path.join(__dirname, '../lib/data/temario-raw.json')
const OUT_PATH = path.join(__dirname, '../lib/data/temario.json')
const ENV_PATH = path.join(__dirname, '../.env.local')

const envContent = fs.readFileSync(ENV_PATH, 'utf8')
const apiKey = envContent.match(/ANTHROPIC_API_KEY='([^']+)'/)?.[1]
assert(apiKey, 'ANTHROPIC_API_KEY not found in .env.local')

const client = new Anthropic({ apiKey })
const raw = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'))

let result = []
if (fs.existsSync(OUT_PATH)) {
  try { result = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8')) } catch {}
}
const done = new Set(result.filter(n => n.resumen && n.mnemonico).map(n => n.slug))
console.log(`Already done: ${done.size}/${raw.length} normas`)

// Start from existing, fill in missing
result = raw.map(r => result.find(e => e.slug === r.slug) ?? { ...r })

async function generateForNorma(norma) {
  const prompt = `Eres un preparador de oposiciones para Administración C1 (Comunidad de Madrid).
Para la siguiente norma, genera:
1. Un RESUMEN de máximo 300 palabras con los puntos clave para el examen.
2. Una REGLA MNEMOTÉCNICA para recordar los aspectos más importantes (acrónimo, historia corta, asociación visual o número clave).

Responde SOLO con JSON (sin markdown):
{"resumen":"...","mnemonico":"..."}

Norma: ${norma.titulo}

Texto:
${norma.texto.slice(0, 8000)}`

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2000,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = response.content[0].text.replace(/```json\s*/g, '').replace(/```\s*/g, '')
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  assert(jsonMatch, `No JSON in response for ${norma.titulo}`)
  return JSON.parse(jsonMatch[0])
}

for (const norma of raw) {
  if (done.has(norma.slug)) continue
  console.log(`Generating: ${norma.titulo}...`)

  try {
    const { resumen, mnemonico } = await generateForNorma(norma)
    const idx = result.findIndex(n => n.slug === norma.slug)
    if (idx >= 0) {
      result[idx] = { ...result[idx], resumen, mnemonico }
      delete result[idx].texto  // texto is only needed during generation
    }
    fs.writeFileSync(OUT_PATH, JSON.stringify(result, null, 2))
  } catch (err) {
    console.error(`Error for ${norma.titulo}:`, err.message)
    fs.writeFileSync(OUT_PATH, JSON.stringify(result, null, 2))
  }
}

console.log(`✓ ${result.length} normas → ${OUT_PATH}`)
const withResumen = result.filter(n => n.resumen).length
assert(withResumen === result.length, `${result.length - withResumen} normas missing resumen`)
console.log('✓ Self-check passed')
