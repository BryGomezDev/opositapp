import pdf from 'pdf-parse/lib/pdf-parse.js'
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { createHash } from 'crypto'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CUESTIONARIOS_DIR = path.join(__dirname, '../../Cuestionarios')
const OUT_PATH = path.join(__dirname, '../lib/data/cuestionarios.json')
const SKIP_FOLDERS = ['2019 (OEP 2018-2019)']

function parseFolderName(name) {
  const m = name.match(/^(\d{8}|\d{4})\s+\((.+?)\)$/)
  if (!m) return null
  const raw = m[1]
  const convocatoria = m[2]
  const fecha = raw.length === 8
    ? `${raw.slice(0,2)}/${raw.slice(2,4)}/${raw.slice(4)}`
    : raw
  // Create sortKey: convert DDMMYYYY to YYYYMMDD, pad bare YYYY to YYYY0000 for sorting
  const sortKey = raw.length === 8
    ? `${raw.slice(4)}${raw.slice(2,4)}${raw.slice(0,2)}`
    : `${raw}0000`
  return { fecha, convocatoria, sortKey }
}

function extractModel(filename) {
  const upper = filename.toUpperCase()
  if (upper.includes('MODELOA') || upper.includes('MODELO_A') || upper.includes('MODELO A') || upper.includes('MODELA')) return 'A'
  if (upper.includes('MODELOB') || upper.includes('MODELO_B') || upper.includes('MODELO B') || upper.includes('MODELB')) return 'B'
  // Single-model exams (no A/B distinction)
  return null
}

function isPlantilla(filename) {
  const lower = filename.toLowerCase()
  return lower.includes('plantilla') || lower.includes('respuesta')
}

function isCuestionario(filename) {
  // Anything that's NOT a plantilla and is a PDF
  return filename.endsWith('.pdf') && !isPlantilla(filename)
}

function slugId(convocatoria, modelo) {
  return convocatoria.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') + `-modelo-${modelo.toLowerCase()}`
}

/**
 * Strip running page headers/footers from exam text.
 * Headers appear as: "2024 - ADVO-L – MODELO A Página X de Y" on their own line
 * or inline at the end of option text.
 * Pattern: year - ADVO-L ... Página N de N
 */
function cleanExamText(text) {
  // Remove page header lines: standalone "YYYY - ADVO-L..." lines
  return text.replace(/\d{4}\s*-\s*ADVO[–-]L\s*[-–]?[^Pp]*Página\s+\d+\s+de\s+\d+/g, '')
            .replace(/Página\s+\d+\s+de\s+\d+\s+\d{4}\s*ADVO[–-]LI?[^\n]*/g, '')
            .replace(/Página\s+\d+\s+de\s+\d+\b/g, '')
}

/**
 * Strip page header bleed-ins from option text.
 */
function cleanOptionText(text) {
  return text
    .replace(/\s+\d{4}\s*-\s*ADVO[–-]L.*$/i, '')
    .replace(/\s+Página\s+\d+\s+de\s+\d+.*$/i, '')
    .replace(/\s+\d{4}\s+ADVO[–-]LI?.*$/i, '')
    .trim()
}

/**
 * Split exam text into sections:
 * { primeraParte: string, supuestoI: string, supuestoII: string }
 * We skip "Preguntas de reserva" blocks.
 *
 * Key: find PRIMERA PARTE first, then find SUPUESTO I/II that come AFTER it
 * (to avoid matching "SUPUESTO I y SUPUESTO II" in the instructions preamble).
 */
function splitSections(text) {
  const ppIdx = text.search(/PRIMERA PARTE/)

  // Only search for SUPUESTO markers after PRIMERA PARTE
  const afterPP = ppIdx >= 0 ? ppIdx : 0
  const restText = text.slice(afterPP)

  // Find standalone SUPUESTO I (on its own line, not "SUPUESTO I y SUPUESTO II")
  // Look for SUPUESTO I followed by newline or end, not by "y"
  const supIRelIdx = restText.search(/SUPUESTO I\s*\n/)
  const supIIRelIdx = restText.search(/SUPUESTO II\s*\n/)

  const supIIdx = supIRelIdx >= 0 ? afterPP + supIRelIdx : -1
  const supIIIdx = supIIRelIdx >= 0 ? afterPP + supIIRelIdx : -1

  const primeraParte = ppIdx >= 0
    ? text.slice(ppIdx, supIIdx >= 0 ? supIIdx : text.length)
    : text.slice(0, supIIdx >= 0 ? supIIdx : text.length)

  const supuestoI = supIIdx >= 0
    ? text.slice(supIIdx, supIIIdx >= 0 ? supIIIdx : text.length)
    : ''

  const supuestoII = supIIIdx >= 0 ? text.slice(supIIIdx) : ''

  return { primeraParte, supuestoI, supuestoII }
}

/** Enunciado del caso práctico: lo que hay entre "SUPUESTO I/II" y la pregunta 1. */
function extractContexto(section) {
  const end = section.search(/\n\s*1\.\s/)
  if (end < 0) return ''
  return section.slice(0, end)
    .replace(/^SUPUESTO II?\s*\n/, '')
    .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
}

/**
 * Remove "Preguntas de reserva" block from end of a section.
 * Reserve questions are always at the end of each section.
 */
function stripReserva(text) {
  const idx = text.search(/Preguntas de reserva/)
  return idx >= 0 ? text.slice(0, idx) : text
}

/**
 * Parse questions from a section of text.
 * Returns array of { num, pregunta, opciones }.
 *
 * Handles two layouts:
 * 1. Block: each option on its own line "a)   text\nb)   text"
 * 2. Inline pairs: "a)   text   b)   text\nc)   text   d)   text"
 * Mixed forms are handled by scanning for all [abcd]) markers.
 */
function parseQuestionsFromSection(text) {
  const questions = []
  const normalized = text.replace(/\r\n/g, '\n')

  // Split on question boundaries: \n<number>.<spaces>
  const qSplit = normalized.split(/\n(\d{1,3})\.\s{1,6}/)

  for (let i = 1; i < qSplit.length - 1; i += 2) {
    const num = parseInt(qSplit[i])
    if (num < 1 || num > 100) continue
    const body = qSplit[i + 1]

    // Find ALL option markers: "a)" "b)" "c)" "d)" anywhere in body
    // preceded by whitespace (start-of-string, newline, or 1+ spaces for inline)
    // Pattern: (start|newline|1+spaces) + optional spaces + letter + )
    const optPattern = /(?:^|[\n]|[ \t]+)([abcd])\)[ \t]{1,6}/g
    const optStarts = []
    let m
    while ((m = optPattern.exec(body)) !== null) {
      optStarts.push({ letter: m[1].toUpperCase(), start: m.index + m[0].length, matchStart: m.index })
    }

    if (optStarts.length < 4) continue

    // Opciones en orden a→b→c→d, empezando en la última "a)": así una cita como
    // "artículo 49.\nc) del texto refundido" dentro del enunciado no se toma por opción
    const uniqueOpts = []
    let from = optStarts.findLastIndex(o => o.letter === 'A')
    for (const letter of 'ABCD') {
      const i = optStarts.findIndex((o, k) => k >= from && o.letter === letter)
      if (from < 0 || i < 0) break
      uniqueOpts.push(optStarts[i])
      from = i + 1
    }
    if (uniqueOpts.length !== 4) continue

    const opciones = {}
    for (let j = 0; j < uniqueOpts.length; j++) {
      const { letter, start } = uniqueOpts[j]
      const end = j + 1 < uniqueOpts.length ? uniqueOpts[j + 1].matchStart : body.length
      const raw = body.slice(start, end).replace(/\n/g, ' ').replace(/\s+/g, ' ').trim()
      opciones[letter] = cleanOptionText(raw)
    }

    if (Object.keys(opciones).length !== 4) continue

    // Question text: everything before the first option marker
    const pregunta = body.slice(0, uniqueOpts[0].matchStart)
      .replace(/\n/g, ' ').replace(/\s+/g, ' ').trim()

    if (!pregunta) continue
    questions.push({ num, pregunta, opciones })
  }
  return questions
}

/**
 * Parse answer key from plantilla text.
 * Handles:
 *   "1. d\n2. b\n..." (lowercase)
 *   "1. D\n2. B\n..." (uppercase)
 *   "ANULADA" entries (skipped)
 *
 * Returns Map: section -> { num -> letter }
 * Sections: 'primera', 'supuestoI', 'supuestoII'
 */
function parseAnswerKey(text) {
  const result = { primera: {}, supuestoI: {}, supuestoII: {} }
  let currentSection = 'primera'

  const lines = text.split('\n')
  for (const line of lines) {
    const trimmed = line.trim()

    // Detect section changes
    if (/^(preguntas de )?reserva/i.test(trimmed)) {
      currentSection = null
      continue
    }
    if (/primera parte/i.test(trimmed)) {
      currentSection = 'primera'
      continue
    }
    if (/supuesto ii/i.test(trimmed)) {
      currentSection = 'supuestoII'
      continue
    }
    if (/supuesto i[^i]/i.test(trimmed) || /^supuesto i$/i.test(trimmed)) {
      currentSection = 'supuestoI'
      continue
    }
    if (!currentSection) continue

    // Match "N. letter" or "N. ANULADA" or "N. letter Modificada"
    const m = trimmed.match(/^(\d+)\.\s+([ABCDabcd])\b/)
    if (m) {
      const num = parseInt(m[1])
      const letter = m[2].toUpperCase()
      if (num >= 1 && num <= 100) {
        result[currentSection][num] = letter
      }
    }
    // ANULADA - we store null to indicate it was cancelled
    const mAnulada = trimmed.match(/^(\d+)\.\s+[Aa]nulada/i)
    if (mAnulada) {
      const num = parseInt(mAnulada[1])
      if (num >= 1 && num <= 100) {
        result[currentSection][num] = 'ANULADA'
      }
    }
  }

  return result
}

/**
 * Merge questions from all sections into a linear list with global numbering.
 * - Primera parte: q1-70 → global nums 1-70
 * - Supuesto I: q1-20 → global nums 71-90
 * - Supuesto II: q1-20 → global nums 91-110
 * Answer key uses same section-based lookup.
 * Skips ANULADA questions.
 */
function mergeQuestions(parsedSections, answerKey) {
  const preguntas = []

  const addSection = (questions, answers, offset, supuesto) => {
    for (const q of questions) {
      const correcta = answers[q.num]
      if (!correcta || correcta === 'ANULADA') continue
      preguntas.push({
        num: q.num + offset,
        pregunta: q.pregunta,
        opciones: q.opciones,
        correcta,
        ...(supuesto && { supuesto }),
      })
    }
  }

  addSection(parsedSections.primeraParte, answerKey.primera, 0)
  addSection(parsedSections.supuestoI, answerKey.supuestoI, 70, 'I')
  addSection(parsedSections.supuestoII, answerKey.supuestoII, 90, 'II')

  return preguntas
}

const cuestionarios = []
// La misma plantilla en dos exámenes distintos = uno de los dos está mal corregido
const plantillasVistas = new Map()
const folders = fs.readdirSync(CUESTIONARIOS_DIR).filter(f =>
  !SKIP_FOLDERS.includes(f) &&
  fs.statSync(path.join(CUESTIONARIOS_DIR, f)).isDirectory()
)

for (const folder of folders) {
  const meta = parseFolderName(folder)
  if (!meta) { console.warn(`⚠ Skipping unrecognized folder: ${folder}`); continue }

  const folderPath = path.join(CUESTIONARIOS_DIR, folder)
  const allFiles = fs.readdirSync(folderPath).filter(f => f.endsWith('.pdf'))
  const cuestionarioFiles = allFiles.filter(isCuestionario)
  const plantillaFiles = allFiles.filter(isPlantilla)

  // Determine if exam has explicit models
  const hasModels = cuestionarioFiles.some(f => extractModel(f) !== null)

  if (hasModels) {
    // Process each model separately
    for (const cFile of cuestionarioFiles) {
      const modelo = extractModel(cFile)
      if (!modelo) { console.warn(`⚠ Could not detect model for: ${cFile}`); continue }

      const plantilla = plantillaFiles.find(p => extractModel(p) === modelo)
        ?? plantillaFiles.find(p => extractModel(p) === null) // fallback: single plantilla
      if (!plantilla) { console.warn(`⚠ No plantilla for ${folder} Modelo ${modelo}`); continue }

      await processCuestionario(folderPath, cFile, plantilla, meta, modelo, cuestionarios)
    }
  } else {
    // Single model exam — use 'A' as default modelo
    if (cuestionarioFiles.length === 0) { console.warn(`⚠ No cuestionario files in ${folder}`); continue }
    if (plantillaFiles.length === 0) { console.warn(`⚠ No plantilla files in ${folder}`); continue }

    const cFile = cuestionarioFiles[0]
    const plantilla = plantillaFiles[0]
    await processCuestionario(folderPath, cFile, plantilla, meta, 'A', cuestionarios)
  }
}

async function processCuestionario(folderPath, cFile, plantilla, meta, modelo, out) {
  console.log(`Processing: ${path.basename(folderPath)} / ${cFile} [Modelo ${modelo}]`)

  const qText = cleanExamText((await pdf(fs.readFileSync(path.join(folderPath, cFile)))).text)
  const pText = (await pdf(fs.readFileSync(path.join(folderPath, plantilla)))).text

  const hash = createHash('sha256').update(fs.readFileSync(path.join(folderPath, plantilla))).digest('hex')
  assert(!plantillasVistas.has(hash), `Plantilla repetida: ${folderPath} usa la misma que ${plantillasVistas.get(hash)}`)
  plantillasVistas.set(hash, folderPath)

  const { primeraParte, supuestoI, supuestoII } = splitSections(qText)

  const ppClean = stripReserva(primeraParte)
  const sIClean = stripReserva(supuestoI)
  const sIIClean = stripReserva(supuestoII)

  const parsedSections = {
    primeraParte: parseQuestionsFromSection(ppClean),
    supuestoI: parseQuestionsFromSection(sIClean),
    supuestoII: parseQuestionsFromSection(sIIClean),
  }

  const answerKey = parseAnswerKey(pText)

  console.log(`  Questions parsed: pp=${parsedSections.primeraParte.length} sI=${parsedSections.supuestoI.length} sII=${parsedSections.supuestoII.length}`)
  console.log(`  Answers: pp=${Object.keys(answerKey.primera).length} sI=${Object.keys(answerKey.supuestoI).length} sII=${Object.keys(answerKey.supuestoII).length}`)

  const preguntas = mergeQuestions(parsedSections, answerKey)

  if (preguntas.length < 20) {
    console.warn(`⚠ Only ${preguntas.length} questions for ${path.basename(folderPath)} Modelo ${modelo}`)
  }

  out.push({
    id: slugId(meta.convocatoria, modelo),
    convocatoria: meta.convocatoria,
    modelo,
    fecha: meta.fecha,
    sortKey: meta.sortKey,
    supuestos: { I: extractContexto(sIClean), II: extractContexto(sIIClean) },
    preguntas,
  })
}

// Sort chronologically (most recent first) using sortKey
cuestionarios.sort((a, b) => b.sortKey.localeCompare(a.sortKey))

// Remove sortKey before writing (not needed in output)
const output = cuestionarios.map(c => {
  const { sortKey, ...rest } = c
  return rest
})

fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2))
console.log(`\n✓ ${cuestionarios.length} cuestionarios → ${OUT_PATH}`)
cuestionarios.forEach(c => console.log(`  ${c.id}: ${c.preguntas.length} preguntas`))

assert(cuestionarios.length >= 10, `Expected >=10 cuestionarios, got ${cuestionarios.length}`)

// Una pregunta repetida (Modelo A/B) debe tener la misma respuesta correcta en ambos
const norm = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const vistas = new Map()
for (const c of output) {
  assert(c.supuestos.I && c.supuestos.II, `${c.id}: falta el enunciado de un supuesto`)
  for (const q of c.preguntas) {
    const k = norm(q.pregunta) + '|' + Object.values(q.opciones).map(norm).sort().join('|')
    const r = norm(q.opciones[q.correcta])
    assert(!vistas.has(k) || vistas.get(k).r === r, `Respuesta distinta: ${c.id} nº ${q.num} y ${vistas.get(k)?.id}`)
    vistas.set(k, { r, id: `${c.id} nº ${q.num}` })
  }
}
console.log('✓ Self-check passed')
