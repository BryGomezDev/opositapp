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
  // Remove recurring page headers: "NORMATIVA PARA INGRESO ... § N  Title\n– N –"
  return text
    .replace(/NORMATIVA PARA INGRESO EN EL CUERPO GENERAL ADMINISTRATIVO[^\n]*\n§[^\n]*\n–\s*\d+\s*–/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

console.log('Cargando PDF completo...')
const buf = fs.readFileSync(PDF_PATH)
const data = await pdf(buf)

const text = data.text

// Body sections start at the first § N\n marker (no dot, just number then newline)
// Section 1 is intro (uses page-header format), actual norms are §2–§66
// Body format: § N\nTitle line(s)\ncontent...
// Sections are separated by the next § N\n marker

// Find body start: first § followed by just digits then \n
const bodyStart = text.indexOf('§ 2\n')
assert(bodyStart > 0, 'Could not find body start (§ 2\\n)')

const bodyText = text.slice(bodyStart)

// Regex: § N\n then block until next section
// ponytail: single block capture; extractTitle() handles multi-line titles (up to 3 lines, <150 chars each)
const sectionRegex = /§\s+(\d+)\n([\s\S]*?)(?=§\s+\d+\n|$)/g

function extractTitle(block) {
  const lines = block.split('\n').map(l => l.trim()).filter(Boolean)
  const titleLines = []
  for (const line of lines) {
    if (line.length > 150) break  // body text starts
    if (titleLines.length >= 3) break  // max 3 title lines
    titleLines.push(line)
  }
  return titleLines.join(' ')
}

function extractBody(block, titulo) {
  // Drop the lines that became the title
  const lines = block.split('\n')
  let charsLeft = titulo.length
  let i = 0
  while (i < lines.length && charsLeft > 0) {
    charsLeft -= lines[i].trim().length
    i++
  }
  return lines.slice(i).join('\n')
}

const normas = []

for (const match of bodyText.matchAll(sectionRegex)) {
  const seccion = parseInt(match[1])
  const block = match[2]
  const titulo = extractTitle(block)
  const texto = trimPageMarkers(extractBody(block, titulo))
  normas.push({
    slug: `${seccion}-${slugify(titulo).slice(0, 55)}`,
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
assert(normas.every(n => n.texto.length > 0), 'All normas should have non-empty texto')
console.log('✓ Self-check passed')
console.log('\nFirst 5 normas:')
normas.slice(0, 5).forEach(n => console.log(`  § ${n.seccion}: ${n.titulo} (${n.texto.length} chars)`))
