# Oposición C1 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Next.js study app for Administración C1 (Comunidad de Madrid) that generates summaries, mnemonics, and test questions from PDF source material.

**Architecture:** Build-time scripts extract PDF text and call Claude to pre-generate all content as JSON. Next.js Server Components import that JSON statically. Client Components handle interactivity and persist progress to localStorage.

**Tech Stack:** Next.js 16, TypeScript 5, Tailwind 4, `@anthropic-ai/sdk`, `pdf-parse@1`, Node.js 25

**Spec:** `docs/superpowers/specs/2026-12-15-oposicion-c1-design.md`

## Global Constraints

- All scripts run from `web/` directory: `node scripts/<name>.mjs`
- PDF source files are at `../Temario/` and `../Cuestionarios/` relative to `web/`
- JSON data lives at `lib/data/*.json` — never edit these files by hand, re-run the script
- Anthropic API key is in `.env.local` as `ANTHROPIC_API_KEY`
- Skip `Cuestionarios/2019 (OEP 2018-2019)/` — scanned PDFs
- Scripts must be idempotent: skip already-processed items to avoid double Claude costs
- TypeScript strict mode is on (`"strict": true` in tsconfig.json)
- `resolveJsonModule: true` — JSON files can be imported directly
- Run `npx tsc --noEmit` after every UI task to verify types

---

### Task 1: Foundation — types, progress helper, placeholder data files, layout

**Files:**
- Create: `lib/types.ts`
- Create: `lib/progress.ts`
- Create: `lib/data/constitucion-raw.json`
- Create: `lib/data/temario-raw.json`
- Create: `lib/data/constitucion.json`
- Create: `lib/data/temario.json`
- Create: `lib/data/cuestionarios.json`
- Modify: `app/layout.tsx`

**Interfaces:**
- Produces: `Articulo`, `Norma`, `Cuestionario`, `Progress`, `PreguntaExamen`, `Pregunta`, `Opciones` — shared by all tasks

- [ ] **Step 1: Create `lib/types.ts`**

```typescript
export type Opciones = Record<"A" | "B" | "C" | "D", string>

export type Pregunta = {
  id: string
  pregunta: string
  opciones: Opciones
  correcta: "A" | "B" | "C" | "D"
  explicacion: string
}

export type Articulo = {
  num: number
  titulo: string
  texto: string
  preguntas: Pregunta[]
}

export type Norma = {
  slug: string
  seccion: number
  titulo: string
  resumen: string
  mnemonico: string
}

export type PreguntaExamen = {
  num: number
  pregunta: string
  opciones: Opciones
  correcta: "A" | "B" | "C" | "D"
}

export type Cuestionario = {
  id: string
  convocatoria: string
  modelo: "A" | "B"
  fecha: string
  preguntas: PreguntaExamen[]
}

export type SimulacroResultado = {
  fecha: string
  aciertos: number
  total: number
}

export type Progress = {
  constitucion: {
    respondidas: Record<string, "A" | "B" | "C" | "D">
    falladas: string[]
  }
  temario: {
    estudiadas: string[]
  }
  simulacros: {
    resultados: Record<string, SimulacroResultado>
  }
}
```

- [ ] **Step 2: Create `lib/progress.ts`**

```typescript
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
```

- [ ] **Step 3: Create placeholder JSON files** (empty arrays so TypeScript imports don't fail before scripts run)

```bash
mkdir -p lib/data
echo "[]" > lib/data/constitucion-raw.json
echo "[]" > lib/data/temario-raw.json
echo "[]" > lib/data/constitucion.json
echo "[]" > lib/data/temario.json
echo "[]" > lib/data/cuestionarios.json
```

- [ ] **Step 4: Update `app/layout.tsx`** — fix metadata, keep Geist fonts

```tsx
import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Oposición C1 — Administración CM",
  description: "Preparación de la oposición Administración C1 Comunidad de Madrid",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-gray-50 text-gray-900">{children}</body>
    </html>
  )
}
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add lib/types.ts lib/progress.ts lib/data/ app/layout.tsx
git commit -m "feat: foundation types, progress helper, placeholder data"
```

---

### Task 2: `scripts/extract-constitucion.mjs`

**Files:**
- Create: `scripts/extract-constitucion.mjs`

**Interfaces:**
- Consumes: PDF at `../Temario/Código ADVO/442_Normativa_para_ingreso_en_el_Cuerpo_General_Administrativo_de_la_Administracion_del_Estado.pdf`
- Produces: `lib/data/constitucion-raw.json` — `Omit<Articulo, "preguntas"> & { preguntas: [] }[]`

- [ ] **Step 1: Create `scripts/extract-constitucion.mjs`**

```javascript
import pdf from 'pdf-parse/lib/pdf-parse.js'
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PDF_PATH = path.join(__dirname, '../../Temario/Código ADVO/442_Normativa_para_ingreso_en_el_Cuerpo_General_Administrativo_de_la_Administracion_del_Estado.pdf')
const OUT_PATH = path.join(__dirname, '../lib/data/constitucion-raw.json')

// Spanish Constitution article-to-Title mapping
const TITULO_MAP = [
  { from: 1,   to: 9,   titulo: 'Título Preliminar' },
  { from: 10,  to: 55,  titulo: 'Título I — Derechos y deberes fundamentales' },
  { from: 56,  to: 65,  titulo: 'Título II — La Corona' },
  { from: 66,  to: 96,  titulo: 'Título III — Las Cortes Generales' },
  { from: 97,  to: 107, titulo: 'Título IV — El Gobierno y la Administración' },
  { from: 108, to: 116, titulo: 'Título V — Relaciones Gobierno-Cortes' },
  { from: 117, to: 127, titulo: 'Título VI — El Poder Judicial' },
  { from: 128, to: 136, titulo: 'Título VII — Economía y Hacienda' },
  { from: 137, to: 158, titulo: 'Título VIII — Organización Territorial' },
  { from: 159, to: 165, titulo: 'Título IX — El Tribunal Constitucional' },
  { from: 166, to: 169, titulo: 'Título X — Reforma Constitucional' },
]

function getTitulo(num) {
  return TITULO_MAP.find(t => num >= t.from && num <= t.to)?.titulo ?? ''
}

console.log('Cargando PDF completo (puede tardar ~60s)...')
const buf = fs.readFileSync(PDF_PATH)
const data = await pdf(buf)   // no max — need all 169 articles

const start = data.text.indexOf('Artículo 1.')
const end = data.text.indexOf('Ley Orgánica 2/1979', start)
assert(start > 0, 'No se encontró "Artículo 1." en el PDF')
assert(end > start, 'No se encontró el límite final de la Constitución')

const slice = data.text.slice(start, end)
const regex = /Artículo (\d+)\.\s+([\s\S]*?)(?=Artículo \d+\.|$)/g
const articles = []

for (const match of slice.matchAll(regex)) {
  const num = parseInt(match[1])
  articles.push({
    num,
    titulo: getTitulo(num),
    texto: match[2].replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim(),
    preguntas: [],
  })
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true })
fs.writeFileSync(OUT_PATH, JSON.stringify(articles, null, 2))
console.log(`✓ ${articles.length} artículos → ${OUT_PATH}`)

// Self-check: Spanish Constitution has 169 articles
assert(articles.length >= 150, `Expected >=150 articles, got ${articles.length}`)
assert(articles[0].num === 1, 'First article should be Art. 1')
assert(articles[0].texto.includes('Estado social'), 'Art. 1 text looks wrong')
console.log('✓ Self-check passed')
```

- [ ] **Step 2: Run the script**

```bash
node scripts/extract-constitucion.mjs
```

Expected output:
```
Cargando PDF completo (puede tardar ~60s)...
✓ 169 artículos → .../lib/data/constitucion-raw.json
✓ Self-check passed
```

If `articles.length` < 150: the regex is not capturing all articles — inspect `slice` for formatting anomalies (some articles may use `Artículo 1  ` with two spaces instead of `Artículo 1. `). Adapt the regex if needed.

- [ ] **Step 3: Spot-check the output**

```bash
node -e "const d = JSON.parse(require('fs').readFileSync('lib/data/constitucion-raw.json')); console.log('Total:', d.length); console.log('Art.1:', d[0].texto.slice(0,80)); console.log('Art.169:', d[d.length-1])"
```

- [ ] **Step 4: Commit**

```bash
git add scripts/extract-constitucion.mjs lib/data/constitucion-raw.json
git commit -m "feat: extract-constitucion script — 169 articles from PDF"
```

---

### Task 3: `scripts/extract-temario.mjs`

**Files:**
- Create: `scripts/extract-temario.mjs`

**Interfaces:**
- Consumes: same PDF as Task 2
- Produces: `lib/data/temario-raw.json` — `Omit<Norma, "resumen" | "mnemonico"> & { texto: string }[]`

- [ ] **Step 1: Inspect section boundary format**

Before writing the full parser, run this inspector to understand how § markers look in the body of the PDF:

```javascript
// scripts/inspect-temario.mjs  (throwaway)
import pdf from 'pdf-parse/lib/pdf-parse.js'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PDF_PATH = path.join(__dirname, '../../Temario/Código ADVO/442_Normativa_para_ingreso_en_el_Cuerpo_General_Administrativo_de_la_Administracion_del_Estado.pdf')

const buf = fs.readFileSync(PDF_PATH)
const data = await pdf(buf)

// Find the TOC end: last § marker with dots and page numbers
const tocEnd = data.text.lastIndexOf('– III –')
const bodyStart = data.text.indexOf('§', tocEnd)

// Show first 3 section boundaries in the body
let count = 0
let pos = bodyStart
while (count < 3) {
  const next = data.text.indexOf('§', pos + 1)
  if (next < 0) break
  console.log(`\n--- § boundary at char ${next} ---`)
  console.log(JSON.stringify(data.text.slice(next - 5, next + 200)))
  pos = next
  count++
}
```

```bash
node scripts/inspect-temario.mjs
```

Note the exact characters around each `§` marker (newlines, spaces) — adapt the regex in the next step accordingly.

- [ ] **Step 2: Create `scripts/extract-temario.mjs`**

The body of the PDF uses `§ N.\n` markers (newline immediately after the period, unlike the TOC which has spaces + title + dots + page number). Adapt regex from inspector output if needed.

```javascript
import pdf from 'pdf-parse/lib/pdf-parse.js'
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PDF_PATH = path.join(__dirname, '../../Temario/Código ADVO/442_Normativa_para_ingreso_en_el_Cuerpo_General_Administrativo_de_la_Administracion_del_Estado.pdf')
const OUT_PATH = path.join(__dirname, '../lib/data/temario-raw.json')

function slugify(str) {
  return str
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}

function trimPageMarkers(text) {
  // Remove recurring header: "NORMATIVA PARA INGRESO EN EL CUERPO GENERAL..."
  return text
    .replace(/NORMATIVA PARA INGRESO EN EL CUERPO GENERAL ADMINISTRATIVO[^\n]*\n–\s*\d+\s*–/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

console.log('Cargando PDF completo...')
const buf = fs.readFileSync(PDF_PATH)
const data = await pdf(buf)

// Find body start: after the last TOC page-number line
const tocEndMarker = '– III –'
const tocEnd = data.text.lastIndexOf(tocEndMarker)
assert(tocEnd > 0, 'Could not find TOC end marker')
const bodyText = data.text.slice(tocEnd)

// Parse sections: § N. followed by title on next line
const sectionRegex = /§\s+(\d+)\.\n([^\n]+)\n([\s\S]*?)(?=§\s+\d+\.\n|$)/g
const normas = []

for (const match of bodyText.matchAll(sectionRegex)) {
  const seccion = parseInt(match[1])
  const titulo = match[2].trim()
  const texto = trimPageMarkers(match[3])
  normas.push({
    slug: slugify(titulo),
    seccion,
    titulo,
    texto: texto.slice(0, 15000), // cap at 15k chars — enough for Claude summary
    resumen: '',
    mnemonico: '',
  })
}

fs.writeFileSync(OUT_PATH, JSON.stringify(normas, null, 2))
console.log(`✓ ${normas.length} normas → ${OUT_PATH}`)

assert(normas.length >= 20, `Expected >=20 normas, got ${normas.length}`)
assert(normas.some(n => n.titulo.includes('Constitución')), 'Should include Constitución')
console.log('✓ Self-check passed')
```

- [ ] **Step 3: Run and verify**

```bash
node scripts/extract-temario.mjs
node -e "const d = JSON.parse(require('fs').readFileSync('lib/data/temario-raw.json')); d.forEach(n => console.log(n.seccion, n.slug, n.texto.length + ' chars'))"
```

If any norma has 0 chars of text, the TOC-end marker or section regex needs adjustment. Re-run the inspector from Step 1 and adapt the regex.

- [ ] **Step 4: Commit**

```bash
git add scripts/extract-temario.mjs lib/data/temario-raw.json
git commit -m "feat: extract-temario script — normas from PDF"
```

---

### Task 4: `scripts/extract-cuestionarios.mjs`

**Files:**
- Create: `scripts/extract-cuestionarios.mjs`

**Interfaces:**
- Consumes: `../Cuestionarios/*/` PDF files (skip `2019 (OEP 2018-2019)`)
- Produces: `lib/data/cuestionarios.json` — `Cuestionario[]`

- [ ] **Step 1: Inspect one cuestionario + plantilla PDF**

```javascript
// scripts/inspect-cuestionario.mjs (throwaway)
import pdf from 'pdf-parse/lib/pdf-parse.js'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = path.join(__dirname, '../../Cuestionarios')
const folder = '23052026 (OEP 2025)'

const files = fs.readdirSync(path.join(BASE, folder))
console.log('Files:', files)

for (const f of files) {
  const fpath = path.join(BASE, folder, f)
  const data = await pdf(fs.readFileSync(fpath))
  console.log(`\n=== ${f} ===`)
  console.log(data.text.slice(0, 2000))
  console.log('...')
  console.log(data.text.slice(-500))
}
```

```bash
node scripts/inspect-cuestionario.mjs
```

Note the question format (e.g., `1.`, `1.-`, `1) `), option format (e.g., `A)`, `a)`, `A.`), and plantilla answer format (e.g., `1.- A`, `1  A`, grid table). Adapt the regexes in Step 2 accordingly.

- [ ] **Step 2: Create `scripts/extract-cuestionarios.mjs`**

The regexes below assume the most common Spanish civil-service exam PDF format. Adjust based on the inspector output from Step 1.

```javascript
import pdf from 'pdf-parse/lib/pdf-parse.js'
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CUESTIONARIOS_DIR = path.join(__dirname, '../../Cuestionarios')
const OUT_PATH = path.join(__dirname, '../lib/data/cuestionarios.json')
const SKIP_FOLDERS = ['2019 (OEP 2018-2019)']

function parseFolderName(name) {
  // "23052026 (OEP 2025)" → { fecha: "23/05/2026", convocatoria: "OEP 2025" }
  // "2024 (E.OEP 2024)"   → { fecha: "2024",       convocatoria: "E.OEP 2024" }
  const m = name.match(/^(\d{8}|\d{4})\s+\((.+?)\)$/)
  if (!m) return null
  const raw = m[1]
  const convocatoria = m[2]
  const fecha = raw.length === 8
    ? `${raw.slice(0,2)}/${raw.slice(2,4)}/${raw.slice(4)}`
    : raw
  return { fecha, convocatoria }
}

function extractModel(filename) {
  const upper = filename.toUpperCase()
  if (upper.includes('MODELOA') || upper.includes('MODELO_A') || upper.includes('MODELO A') || upper.includes('MODELA')) return 'A'
  if (upper.includes('MODELOB') || upper.includes('MODELO_B') || upper.includes('MODELO B') || upper.includes('MODELB')) return 'B'
  return null
}

function isCuestionario(filename) {
  const lower = filename.toLowerCase()
  return lower.includes('cuestionario') || lower.startsWith('c-') || /^\d{4}/.test(lower)
}

function isPlantilla(filename) {
  return filename.toLowerCase().includes('plantilla') || filename.toLowerCase().includes('respuesta')
}

function slugId(convocatoria, modelo) {
  return convocatoria.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') + `-modelo-${modelo.toLowerCase()}`
}

// Parse questions from cuestionario text
// Handles: "1. Text\nA) opt\nB) opt\nC) opt\nD) opt"
function parseQuestions(text) {
  const questions = []
  // Match numbered questions — adapt this regex based on inspector output
  const qRegex = /(\d+)[.\-\)]\s+([\s\S]*?)(?=\d+[.\-\)]\s+|\n*$)/g
  for (const match of text.matchAll(qRegex)) {
    const num = parseInt(match[1])
    if (num < 1 || num > 100) continue
    const body = match[2]
    // Extract options A B C D
    const optRegex = /([ABCD])[.\)\-]\s*([^\n]+)/g
    const opciones = {}
    for (const opt of body.matchAll(optRegex)) {
      opciones[opt[1]] = opt[2].trim()
    }
    if (Object.keys(opciones).length !== 4) continue
    const pregunta = body.split(/[ABCD][.\)\-]/)[0].replace(/\n/g, ' ').trim()
    questions.push({ num, pregunta, opciones, correcta: null })
  }
  return questions
}

// Parse answer key from plantilla text
// Handles: "1.- A\n2.- B\n..." or "1 A  2 B  3 C..."
function parseAnswerKey(text) {
  const answers = {}
  const regex = /(\d+)[.\-\s]+([ABCD])/g
  for (const match of text.matchAll(regex)) {
    const num = parseInt(match[1])
    if (num >= 1 && num <= 100) answers[num] = match[2]
  }
  return answers
}

const cuestionarios = []
const folders = fs.readdirSync(CUESTIONARIOS_DIR).filter(f =>
  !SKIP_FOLDERS.includes(f) &&
  fs.statSync(path.join(CUESTIONARIOS_DIR, f)).isDirectory()
)

for (const folder of folders) {
  const meta = parseFolderName(folder)
  if (!meta) { console.warn(`⚠ Skipping unrecognized folder: ${folder}`); continue }

  const folderPath = path.join(CUESTIONARIOS_DIR, folder)
  const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.pdf'))
  const cuestionarioFiles = files.filter(isCuestionario)
  const plantillaFiles = files.filter(isPlantilla)

  for (const cFile of cuestionarioFiles) {
    const modelo = extractModel(cFile)
    if (!modelo) { console.warn(`⚠ Could not detect model for: ${cFile}`); continue }

    // Find matching plantilla
    const plantilla = plantillaFiles.find(p => extractModel(p) === modelo)
    if (!plantilla) { console.warn(`⚠ No plantilla found for ${folder} Modelo ${modelo}`); continue }

    console.log(`Processing: ${folder} / Modelo ${modelo}`)

    const qText = (await pdf(fs.readFileSync(path.join(folderPath, cFile)))).text
    const pText = (await pdf(fs.readFileSync(path.join(folderPath, plantilla)))).text

    const rawQuestions = parseQuestions(qText)
    const answers = parseAnswerKey(pText)

    if (Object.keys(answers).length < 10) {
      console.warn(`⚠ Plantilla for ${folder} Modelo ${modelo} yielded only ${Object.keys(answers).length} answers — may need manual review`)
    }

    const preguntas = rawQuestions
      .filter(q => answers[q.num])
      .map(q => ({ ...q, correcta: answers[q.num] }))

    if (preguntas.length < 20) {
      console.warn(`⚠ Only ${preguntas.length} questions parsed for ${folder} Modelo ${modelo}`)
    }

    cuestionarios.push({
      id: slugId(meta.convocatoria, modelo),
      convocatoria: meta.convocatoria,
      modelo,
      fecha: meta.fecha,
      preguntas,
    })
  }
}

cuestionarios.sort((a, b) => b.fecha.localeCompare(a.fecha))
fs.writeFileSync(OUT_PATH, JSON.stringify(cuestionarios, null, 2))
console.log(`✓ ${cuestionarios.length} cuestionarios → ${OUT_PATH}`)

assert(cuestionarios.length >= 10, `Expected >=10 cuestionarios, got ${cuestionarios.length}`)
console.log('✓ Self-check passed')
```

- [ ] **Step 3: Run and verify**

```bash
node scripts/extract-cuestionarios.mjs
node -e "const d = JSON.parse(require('fs').readFileSync('lib/data/cuestionarios.json')); d.forEach(c => console.log(c.id, c.preguntas.length + ' preguntas'))"
```

If any cuestionario has fewer than 50 questions, or if the plantilla yields 0 answers, the PDF format differs from the assumed pattern. Re-run the inspector and adapt `parseQuestions` or `parseAnswerKey`. If the plantilla is unreadable (image-based), create a manual override file `scripts/manual-answers.json` as `{ "<id>": { "1": "A", "2": "C", ... } }` and load it in the script as a fallback.

- [ ] **Step 4: Commit**

```bash
git add scripts/extract-cuestionarios.mjs lib/data/cuestionarios.json
git commit -m "feat: extract-cuestionarios script"
```

---

### Task 5: `scripts/generate-preguntas.mjs`

**Files:**
- Create: `scripts/generate-preguntas.mjs`

**Interfaces:**
- Consumes: `lib/data/constitucion-raw.json`
- Produces: `lib/data/constitucion.json` — full `Articulo[]` with 2 preguntas per article

- [ ] **Step 1: Create `scripts/generate-preguntas.mjs`**

Sends 5 articles per API call (10 questions per call). Idempotent: reads existing output and skips articles that already have questions.

```javascript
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
    // Save incrementally after each batch
    fs.writeFileSync(OUT_PATH, JSON.stringify(result, null, 2))
    saved += batch.length
  } catch (err) {
    console.error(`Error on batch starting Art. ${batch[0].num}:`, err.message)
    // Save what we have so far and continue
    fs.writeFileSync(OUT_PATH, JSON.stringify(result, null, 2))
  }
}

console.log(`✓ Generated questions for ${saved} new articles → ${OUT_PATH}`)
const totalQ = result.reduce((n, a) => n + a.preguntas.length, 0)
console.log(`✓ Total questions in output: ${totalQ}`)
assert(totalQ >= 100, `Expected >=100 questions, got ${totalQ}`)
console.log('✓ Self-check passed')
```

- [ ] **Step 2: Run the script** (takes ~5 minutes, costs ~€0.20)

```bash
node scripts/generate-preguntas.mjs
```

The script saves incrementally — if it fails partway, re-run and it resumes from where it left off.

- [ ] **Step 3: Verify output**

```bash
node -e "const d = JSON.parse(require('fs').readFileSync('lib/data/constitucion.json')); const noQ = d.filter(a => a.preguntas.length === 0); console.log('Total articles:', d.length); console.log('Total questions:', d.reduce((n,a) => n+a.preguntas.length, 0)); if(noQ.length) console.log('Articles with no questions:', noQ.map(a => a.num))"
```

- [ ] **Step 4: Commit**

```bash
git add scripts/generate-preguntas.mjs lib/data/constitucion.json
git commit -m "feat: generate-preguntas script — Claude generates 2 questions per article"
```

---

### Task 6: `scripts/generate-resumenes.mjs` + `package.json` data scripts

**Files:**
- Create: `scripts/generate-resumenes.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes: `lib/data/temario-raw.json`
- Produces: `lib/data/temario.json` — `Norma[]` with resumen and mnemonico

- [ ] **Step 1: Create `scripts/generate-resumenes.mjs`**

Sends one norma per API call. Idempotent: skips normas that already have a resumen.

```javascript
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
const done = new Set(result.filter(n => n.resumen).map(n => n.slug))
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
    max_tokens: 1000,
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
```

- [ ] **Step 2: Run the script** (takes ~5 minutes, costs ~€0.15)

```bash
node scripts/generate-resumenes.mjs
```

- [ ] **Step 3: Add `data` scripts to `package.json`**

Add inside the `"scripts"` block:

```json
"extract": "node scripts/extract-constitucion.mjs && node scripts/extract-temario.mjs && node scripts/extract-cuestionarios.mjs",
"generate": "node scripts/generate-preguntas.mjs && node scripts/generate-resumenes.mjs",
"data": "npm run extract && npm run generate"
```

- [ ] **Step 4: Verify `npm run generate` is idempotent** (should print "Already done: N/N" and exit cleanly)

```bash
npm run generate
```

- [ ] **Step 5: Commit**

```bash
git add scripts/generate-resumenes.mjs package.json lib/data/temario.json
git commit -m "feat: generate-resumenes script + data pipeline scripts"
```

---

### Task 7: Dashboard (`/`)

**Files:**
- Modify: `app/page.tsx`
- Create: `app/components/ProgressStats.tsx`

**Interfaces:**
- Consumes: `lib/data/constitucion.json` → `Articulo[]`, `lib/data/temario.json` → `Norma[]`, `lib/data/cuestionarios.json` → `Cuestionario[]`
- Consumes: `lib/progress.ts` → `getProgress()`

- [ ] **Step 1: Create `app/components/ProgressStats.tsx`** (Client Component — reads localStorage)

```tsx
"use client"

import { useEffect, useState } from "react"
import { getProgress } from "@/lib/progress"
import type { Progress } from "@/lib/types"

type Props = {
  totalPreguntas: number
  totalNormas: number
  totalSimulacros: number
}

export default function ProgressStats({ totalPreguntas, totalNormas, totalSimulacros }: Props) {
  const [progress, setProgress] = useState<Progress | null>(null)

  useEffect(() => { setProgress(getProgress()) }, [])

  if (!progress) return <div className="h-24 animate-pulse bg-gray-100 rounded-xl" />

  const respondidas = Object.keys(progress.constitucion.respondidas).length
  const correctas = respondidas - progress.constitucion.falladas.length
  const pctConst = totalPreguntas > 0 ? Math.round((correctas / totalPreguntas) * 100) : 0
  const normasEstudiadas = progress.temario.estudiadas.length
  const simulacrosHechos = Object.keys(progress.simulacros.resultados).length
  const notaMedia = simulacrosHechos > 0
    ? Math.round(Object.values(progress.simulacros.resultados).reduce((s, r) => s + (r.aciertos / r.total) * 10, 0) / simulacrosHechos * 10) / 10
    : null

  return (
    <div className="grid grid-cols-3 gap-4">
      <StatCard label="Constitución" value={`${pctConst}%`} sub={`${correctas}/${totalPreguntas} correctas`} color="blue" />
      <StatCard label="Temario" value={`${normasEstudiadas}/${totalNormas}`} sub="normas estudiadas" color="green" />
      <StatCard label="Simulacros" value={`${simulacrosHechos}/${totalSimulacros}`} sub={notaMedia ? `nota media ${notaMedia}` : "sin completar"} color="purple" />
    </div>
  )
}

function StatCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 border-blue-200 text-blue-700",
    green: "bg-green-50 border-green-200 text-green-700",
    purple: "bg-purple-50 border-purple-200 text-purple-700",
  }
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <div className="text-sm font-medium opacity-70">{label}</div>
      <div className="text-3xl font-bold mt-1">{value}</div>
      <div className="text-xs mt-1 opacity-70">{sub}</div>
    </div>
  )
}
```

- [ ] **Step 2: Replace `app/page.tsx`**

```tsx
import Link from "next/link"
import constituciones from "@/lib/data/constitucion.json"
import normas from "@/lib/data/temario.json"
import cuestionarios from "@/lib/data/cuestionarios.json"
import ProgressStats from "./components/ProgressStats"
import type { Articulo, Norma, Cuestionario } from "@/lib/types"

const totalPreguntas = (constituciones as Articulo[]).reduce((n, a) => n + a.preguntas.length, 0)

const MODES = [
  { href: "/constitucion", label: "Constitución", desc: `${totalPreguntas} preguntas tipo test`, emoji: "📜", color: "blue" },
  { href: "/temario", label: "Temario", desc: `${(normas as Norma[]).length} normas con resumen`, emoji: "📚", color: "green" },
  { href: "/simulacros", label: "Simulacros", desc: `${(cuestionarios as Cuestionario[]).length} exámenes reales`, emoji: "⏱️", color: "purple" },
]

export default function Home() {
  return (
    <main className="max-w-3xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-2">Oposición C1</h1>
      <p className="text-gray-500 mb-8">Administración — Comunidad de Madrid</p>

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Tu progreso</h2>
        <ProgressStats
          totalPreguntas={totalPreguntas}
          totalNormas={(normas as Norma[]).length}
          totalSimulacros={(cuestionarios as Cuestionario[]).length}
        />
      </section>

      <section>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Modos de estudio</h2>
        <div className="grid grid-cols-1 gap-4">
          {MODES.map(m => (
            <Link key={m.href} href={m.href}
              className="flex items-center gap-4 p-5 rounded-xl border border-gray-200 hover:border-gray-400 hover:bg-white transition-colors">
              <span className="text-3xl">{m.emoji}</span>
              <div>
                <div className="font-semibold">{m.label}</div>
                <div className="text-sm text-gray-500">{m.desc}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  )
}
```

- [ ] **Step 3: TypeScript check**

```bash
npx tsc --noEmit
```

- [ ] **Step 4: Visual check** — open `http://localhost:3000`, verify 3 mode cards and progress stats render.

- [ ] **Step 5: Commit**

```bash
git add app/page.tsx app/components/ProgressStats.tsx
git commit -m "feat: dashboard page with progress stats"
```

---

### Task 8: Constitution test (`/constitucion`)

**Files:**
- Create: `app/constitucion/page.tsx`
- Create: `app/components/TestEngine.tsx`

**Interfaces:**
- Consumes: `lib/data/constitucion.json` → `Articulo[]`
- Consumes/produces: `lib/progress.ts` → `getProgress()`, `updateProgress()`

- [ ] **Step 1: Create `app/components/TestEngine.tsx`** (Client Component)

```tsx
"use client"

import { useState, useCallback } from "react"
import { updateProgress } from "@/lib/progress"
import type { Pregunta } from "@/lib/types"

type Props = { preguntas: Pregunta[] }

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function TestEngine({ preguntas }: Props) {
  const [queue] = useState(() => shuffle(preguntas))
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [score, setScore] = useState({ correct: 0, total: 0 })
  const [finished, setFinished] = useState(false)

  const current = queue[idx]

  const handleAnswer = useCallback((option: string) => {
    if (selected) return
    setSelected(option)
    const isCorrect = option === current.correcta

    updateProgress(p => ({
      ...p,
      constitucion: {
        respondidas: { ...p.constitucion.respondidas, [current.id]: option as "A"|"B"|"C"|"D" },
        falladas: isCorrect
          ? p.constitucion.falladas.filter(id => id !== current.id)
          : [...new Set([...p.constitucion.falladas, current.id])],
      },
    }))

    setScore(s => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }))
  }, [selected, current])

  const handleNext = () => {
    if (idx + 1 >= queue.length) { setFinished(true); return }
    setIdx(i => i + 1)
    setSelected(null)
  }

  if (finished) {
    const pct = Math.round((score.correct / score.total) * 100)
    return (
      <div className="text-center py-16">
        <div className="text-6xl font-bold mb-4">{pct}%</div>
        <p className="text-gray-500 mb-8">{score.correct} de {score.total} respuestas correctas</p>
        <button onClick={() => { setIdx(0); setSelected(null); setFinished(false); setScore({ correct: 0, total: 0 }) }}
          className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
          Repetir test
        </button>
      </div>
    )
  }

  const OPTS = ["A", "B", "C", "D"] as const

  return (
    <div>
      <div className="flex justify-between text-sm text-gray-400 mb-6">
        <span>{idx + 1} / {queue.length}</span>
        <span>{score.correct} correctas</span>
      </div>

      <p className="text-sm text-gray-500 mb-2">{current.id.replace('const-', 'Art. ').replace(/-\d+$/, '')}</p>
      <h2 className="text-lg font-medium mb-6">{current.pregunta}</h2>

      <div className="space-y-3">
        {OPTS.map(opt => {
          let cls = "w-full text-left p-4 rounded-xl border transition-colors "
          if (!selected) {
            cls += "border-gray-200 hover:border-gray-400 hover:bg-white"
          } else if (opt === current.correcta) {
            cls += "border-green-500 bg-green-50 text-green-800"
          } else if (opt === selected) {
            cls += "border-red-400 bg-red-50 text-red-800"
          } else {
            cls += "border-gray-200 opacity-50"
          }
          return (
            <button key={opt} className={cls} onClick={() => handleAnswer(opt)}>
              <span className="font-semibold mr-2">{opt})</span>{current.opciones[opt]}
            </button>
          )
        })}
      </div>

      {selected && (
        <div className="mt-6 p-4 bg-gray-50 rounded-xl text-sm text-gray-700">
          <strong>Explicación:</strong> {current.explicacion}
        </div>
      )}

      {selected && (
        <button onClick={handleNext}
          className="mt-4 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
          Siguiente →
        </button>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Create `app/constitucion/page.tsx`** (Server Component wrapper)

```tsx
import constituciones from "@/lib/data/constitucion.json"
import TestEngine from "@/app/components/TestEngine"
import type { Articulo } from "@/lib/types"

export default function ConstitucionPage() {
  const allPreguntas = (constituciones as Articulo[]).flatMap(a => a.preguntas)
  return (
    <main className="max-w-2xl mx-auto p-8">
      <a href="/" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Inicio</a>
      <h1 className="text-2xl font-bold mb-8">Test — Constitución Española</h1>
      <TestEngine preguntas={allPreguntas} />
    </main>
  )
}
```

- [ ] **Step 3: TypeScript check + visual test**

```bash
npx tsc --noEmit
```

Open `http://localhost:3000/constitucion`. Click an option — verify correct answer turns green, wrong turns red, explanation appears, "Siguiente" advances.

- [ ] **Step 4: Commit**

```bash
git add app/constitucion/page.tsx app/components/TestEngine.tsx
git commit -m "feat: constitution test page with progress tracking"
```

---

### Task 9: Temario grid (`/temario`) + norma detail (`/temario/[slug]`)

**Files:**
- Create: `app/temario/page.tsx`
- Create: `app/components/NormaGrid.tsx`
- Create: `app/temario/[slug]/page.tsx`
- Create: `app/components/EstudiadaButton.tsx`

**Interfaces:**
- Consumes: `lib/data/temario.json` → `Norma[]`
- Consumes/produces: `lib/progress.ts` → `getProgress()`, `updateProgress()`

- [ ] **Step 1: Create `app/components/NormaGrid.tsx`** (Client Component — reads localStorage for highlight)

```tsx
"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { getProgress } from "@/lib/progress"
import type { Norma } from "@/lib/types"

export default function NormaGrid({ normas }: { normas: Norma[] }) {
  const [estudiadas, setEstudiadas] = useState<Set<string>>(new Set())
  useEffect(() => { setEstudiadas(new Set(getProgress().temario.estudiadas)) }, [])

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {normas.map(n => (
        <Link key={n.slug} href={`/temario/${n.slug}`}
          className={`p-4 rounded-xl border transition-colors hover:border-gray-400 ${
            estudiadas.has(n.slug) ? "border-green-400 bg-green-50" : "border-gray-200 bg-white"
          }`}>
          <div className="text-xs text-gray-400 mb-1">§ {n.seccion}</div>
          <div className="font-medium text-sm">{n.titulo}</div>
          {estudiadas.has(n.slug) && <div className="text-xs text-green-600 mt-1">✓ Estudiada</div>}
        </Link>
      ))}
    </div>
  )
}
```

- [ ] **Step 2: Create `app/temario/page.tsx`**

```tsx
import normas from "@/lib/data/temario.json"
import NormaGrid from "@/app/components/NormaGrid"
import type { Norma } from "@/lib/types"

export default function TemarioPage() {
  return (
    <main className="max-w-3xl mx-auto p-8">
      <a href="/" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Inicio</a>
      <h1 className="text-2xl font-bold mb-2">Temario</h1>
      <p className="text-gray-500 mb-8">{(normas as Norma[]).length} normas</p>
      <NormaGrid normas={normas as Norma[]} />
    </main>
  )
}
```

- [ ] **Step 3: Create `app/components/EstudiadaButton.tsx`** (Client Component)

```tsx
"use client"

import { useState, useEffect } from "react"
import { getProgress, updateProgress } from "@/lib/progress"

export default function EstudiadaButton({ slug }: { slug: string }) {
  const [estudiada, setEstudiada] = useState(false)

  useEffect(() => {
    setEstudiada(getProgress().temario.estudiadas.includes(slug))
  }, [slug])

  const toggle = () => {
    updateProgress(p => ({
      ...p,
      temario: {
        estudiadas: estudiada
          ? p.temario.estudiadas.filter(s => s !== slug)
          : [...p.temario.estudiadas, slug],
      },
    }))
    setEstudiada(e => !e)
  }

  return (
    <button onClick={toggle}
      className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
        estudiada
          ? "bg-green-100 text-green-700 hover:bg-green-200"
          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}>
      {estudiada ? "✓ Marcada como estudiada" : "Marcar como estudiada"}
    </button>
  )
}
```

- [ ] **Step 4: Create `app/temario/[slug]/page.tsx`**

```tsx
import { notFound } from "next/navigation"
import normas from "@/lib/data/temario.json"
import EstudiadaButton from "@/app/components/EstudiadaButton"
import type { Norma } from "@/lib/types"

export function generateStaticParams() {
  return (normas as Norma[]).map(n => ({ slug: n.slug }))
}

export default async function NormaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const norma = (normas as Norma[]).find(n => n.slug === slug)
  if (!norma) notFound()

  return (
    <main className="max-w-2xl mx-auto p-8">
      <a href="/temario" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Temario</a>
      <div className="text-xs text-gray-400 mb-1">§ {norma.seccion}</div>
      <h1 className="text-2xl font-bold mb-6">{norma.titulo}</h1>

      <div className="mb-6">
        <EstudiadaButton slug={norma.slug} />
      </div>

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Resumen</h2>
        <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-line">{norma.resumen}</div>
      </section>

      <section className="p-5 bg-amber-50 border border-amber-200 rounded-xl">
        <h2 className="text-sm font-semibold text-amber-700 uppercase tracking-wide mb-2">Regla mnemotécnica</h2>
        <p className="text-amber-900">{norma.mnemonico}</p>
      </section>
    </main>
  )
}
```

- [ ] **Step 5: TypeScript check + visual test**

```bash
npx tsc --noEmit
```

Open `/temario` → click a norma → verify resumen and mnemónico render, "Marcar" button toggles and persists on refresh.

- [ ] **Step 6: Commit**

```bash
git add app/temario/ app/components/NormaGrid.tsx app/components/EstudiadaButton.tsx
git commit -m "feat: temario grid and norma detail pages"
```

---

### Task 10: Simulacros list (`/simulacros`)

**Files:**
- Create: `app/simulacros/page.tsx`
- Create: `app/components/SimulacrosList.tsx`

**Interfaces:**
- Consumes: `lib/data/cuestionarios.json` → `Cuestionario[]`
- Consumes: `lib/progress.ts` → `getProgress()`

- [ ] **Step 1: Create `app/components/SimulacrosList.tsx`** (Client Component — shows prior results)

```tsx
"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { getProgress } from "@/lib/progress"
import type { Cuestionario, SimulacroResultado } from "@/lib/types"

export default function SimulacrosList({ cuestionarios }: { cuestionarios: Cuestionario[] }) {
  const [resultados, setResultados] = useState<Record<string, SimulacroResultado>>({})
  useEffect(() => { setResultados(getProgress().simulacros.resultados) }, [])

  return (
    <div className="space-y-3">
      {cuestionarios.map(c => {
        const r = resultados[c.id]
        const nota = r ? Math.round((r.aciertos / r.total) * 10 * 10) / 10 : null
        return (
          <Link key={c.id} href={`/simulacros/${c.id}`}
            className="flex items-center justify-between p-4 rounded-xl border border-gray-200 hover:border-gray-400 bg-white transition-colors">
            <div>
              <div className="font-medium">{c.convocatoria} — Modelo {c.modelo}</div>
              <div className="text-sm text-gray-400">{c.fecha} · {c.preguntas.length} preguntas</div>
            </div>
            {nota !== null && (
              <div className={`text-lg font-bold ${nota >= 5 ? "text-green-600" : "text-red-500"}`}>
                {nota}/10
              </div>
            )}
          </Link>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 2: Create `app/simulacros/page.tsx`**

```tsx
import cuestionarios from "@/lib/data/cuestionarios.json"
import SimulacrosList from "@/app/components/SimulacrosList"
import type { Cuestionario } from "@/lib/types"

export default function SimulacrosPage() {
  return (
    <main className="max-w-2xl mx-auto p-8">
      <a href="/" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Inicio</a>
      <h1 className="text-2xl font-bold mb-2">Simulacros</h1>
      <p className="text-gray-500 mb-8">{(cuestionarios as Cuestionario[]).length} exámenes reales</p>
      <SimulacrosList cuestionarios={cuestionarios as Cuestionario[]} />
    </main>
  )
}
```

- [ ] **Step 3: TypeScript check + visual test** — open `/simulacros`, verify list renders.

```bash
npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add app/simulacros/page.tsx app/components/SimulacrosList.tsx
git commit -m "feat: simulacros list page"
```

---

### Task 11: Simulacro practice (`/simulacros/[id]`)

**Files:**
- Create: `app/simulacros/[id]/page.tsx`
- Create: `app/components/SimulacroPractice.tsx`

**Interfaces:**
- Consumes: `lib/data/cuestionarios.json` → `Cuestionario[]`
- Consumes/produces: `lib/progress.ts` → `updateProgress()`

- [ ] **Step 1: Create `app/components/SimulacroPractice.tsx`** (Client Component)

```tsx
"use client"

import { useState } from "react"
import { updateProgress } from "@/lib/progress"
import type { Cuestionario } from "@/lib/types"

type Props = { cuestionario: Cuestionario }

export default function SimulacroPractice({ cuestionario }: Props) {
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [submitted, setSubmitted] = useState(false)

  const setAnswer = (num: number, opt: string) => {
    if (submitted) return
    setAnswers(a => ({ ...a, [num]: opt }))
  }

  const handleSubmit = () => {
    setSubmitted(true)
    const aciertos = cuestionario.preguntas.filter(q => answers[q.num] === q.correcta).length
    updateProgress(p => ({
      ...p,
      simulacros: {
        resultados: {
          ...p.simulacros.resultados,
          [cuestionario.id]: {
            fecha: new Date().toISOString().slice(0, 10),
            aciertos,
            total: cuestionario.preguntas.length,
          },
        },
      },
    }))
  }

  if (submitted) {
    const aciertos = cuestionario.preguntas.filter(q => answers[q.num] === q.correcta).length
    const total = cuestionario.preguntas.length
    const nota = Math.round((aciertos / total) * 10 * 10) / 10
    const falladas = cuestionario.preguntas.filter(q => answers[q.num] !== q.correcta)

    return (
      <div>
        <div className="text-center py-8 mb-8 border-b">
          <div className={`text-6xl font-bold mb-2 ${nota >= 5 ? "text-green-600" : "text-red-500"}`}>{nota}/10</div>
          <p className="text-gray-500">{aciertos} de {total} respuestas correctas</p>
        </div>
        <h2 className="font-semibold mb-4">Preguntas falladas ({falladas.length})</h2>
        <div className="space-y-6">
          {falladas.map(q => (
            <div key={q.num} className="p-4 bg-red-50 rounded-xl border border-red-200">
              <p className="font-medium mb-2">{q.num}. {q.pregunta}</p>
              <p className="text-sm text-red-600">Tu respuesta: {answers[q.num] ?? "—"}) {q.opciones[answers[q.num] as "A"|"B"|"C"|"D"] ?? "sin responder"}</p>
              <p className="text-sm text-green-700">Correcta: {q.correcta}) {q.opciones[q.correcta]}</p>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const OPTS = ["A", "B", "C", "D"] as const
  const answered = Object.keys(answers).length

  return (
    <div>
      <div className="sticky top-0 bg-gray-50 py-3 mb-6 border-b flex items-center justify-between">
        <span className="text-sm text-gray-500">{answered}/{cuestionario.preguntas.length} respondidas</span>
        <button onClick={handleSubmit}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm hover:bg-blue-700 disabled:opacity-40"
          disabled={answered === 0}>
          Entregar
        </button>
      </div>

      <div className="space-y-8">
        {cuestionario.preguntas.map(q => (
          <div key={q.num}>
            <p className="font-medium mb-3">{q.num}. {q.pregunta}</p>
            <div className="space-y-2">
              {OPTS.map(opt => (
                <button key={opt} onClick={() => setAnswer(q.num, opt)}
                  className={`w-full text-left p-3 rounded-xl border text-sm transition-colors ${
                    answers[q.num] === opt
                      ? "border-blue-500 bg-blue-50 text-blue-800"
                      : "border-gray-200 hover:border-gray-400"
                  }`}>
                  <span className="font-semibold mr-2">{opt})</span>{q.opciones[opt]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex justify-end">
        <button onClick={handleSubmit}
          className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-40"
          disabled={answered === 0}>
          Entregar examen
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create `app/simulacros/[id]/page.tsx`**

```tsx
import { notFound } from "next/navigation"
import cuestionarios from "@/lib/data/cuestionarios.json"
import SimulacroPractice from "@/app/components/SimulacroPractice"
import type { Cuestionario } from "@/lib/types"

export function generateStaticParams() {
  return (cuestionarios as Cuestionario[]).map(c => ({ id: c.id }))
}

export default async function SimulacroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cuestionario = (cuestionarios as Cuestionario[]).find(c => c.id === id)
  if (!cuestionario) notFound()

  return (
    <main className="max-w-2xl mx-auto p-8">
      <a href="/simulacros" className="text-sm text-gray-400 hover:text-gray-600 mb-6 inline-block">← Simulacros</a>
      <h1 className="text-2xl font-bold mb-1">{cuestionario.convocatoria} — Modelo {cuestionario.modelo}</h1>
      <p className="text-gray-500 mb-8">{cuestionario.fecha} · {cuestionario.preguntas.length} preguntas</p>
      <SimulacroPractice cuestionario={cuestionario} />
    </main>
  )
}
```

- [ ] **Step 3: TypeScript check + visual test**

```bash
npx tsc --noEmit
```

Open a simulacro, answer a few questions, click "Entregar" — verify results screen shows, nota persists on `/simulacros` list.

- [ ] **Step 4: Commit**

```bash
git add app/simulacros/[id]/ app/components/SimulacroPractice.tsx
git commit -m "feat: simulacro practice page with score and review"
```

---

## Running the full app

After all tasks are complete, run data pipeline once then start dev:

```bash
# 1. Generate all data (one-time, ~10 min, ~€0.35)
npm run data

# 2. Start dev server
npm run dev
```

Visit `http://localhost:3000`.
