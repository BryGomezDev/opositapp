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
