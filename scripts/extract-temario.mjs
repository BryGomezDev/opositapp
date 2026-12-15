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

// Regex: § N\n then title (possibly multiline until non-dotted line) then content
// Title ends at the first line that doesn't look like a TOC continuation
// In practice: §N\n then first line is the title (single line), then content
// ponytail: title is first line after § N\n; content = rest until next section
const sectionRegex = /§\s+(\d+)\n([^\n]+)\n([\s\S]*?)(?=§\s+\d+\n|$)/g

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
assert(normas.every(n => n.texto.length > 0), 'All normas should have non-empty texto')
console.log('✓ Self-check passed')
console.log('\nFirst 5 normas:')
normas.slice(0, 5).forEach(n => console.log(`  § ${n.seccion}: ${n.titulo} (${n.texto.length} chars)`))
