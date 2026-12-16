// Limpia constitucion-raw.json (sin PDF, sin API) → lib/data/constitucion-texto.json
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RAW = process.argv[2] ?? path.join(__dirname, '../lib/data/constitucion-raw.json')
const OUT = process.argv[3] ?? path.join(__dirname, '../lib/data/constitucion-texto.json')

const raw = JSON.parse(fs.readFileSync(RAW, 'utf8'))
// Cabeceras/pies de página del PDF del BOE metidos en mitad del texto
const NOISE = /NORMATIVA PARA INGRESO EN EL CUERPO GENERAL ADMINISTRATIVO DE LA ADMINISTRACIÓN DEL ESTADO(?:\s*§\s*2\s*Constitución Española)?\s*–\s*\d+\s*–(?:\s*§\s*3\s*$)?/g
// Encabezado de Título/Capítulo/Sección pegado al final del artículo anterior
const HEAD = /\s(TÍTULO [IVX]+ .*|CAPÍTULO [A-ZÁÉÍÓÚ]+ .*|Sección \d\.ª .*)$/
const HEADS = /(TÍTULO [IVX]+|CAPÍTULO [A-ZÁÉÍÓÚ]+|Sección \d\.ª)\s/g
const DISP = /(?=Disposición (?:adicional|transitoria|derogatoria|final)\b)/

let capitulo = null, seccion = null, pending = ''
const articulos = [], disposiciones = []
for (const a of raw) {
  // el encabezado que quedó al final del artículo anterior se aplica desde este
  const parts = pending.split(HEADS)
  for (let i = 1; i < parts.length; i += 2) {
    const h = `${parts[i]} ${parts[i + 1].trim()}`
    if (h.startsWith('TÍTULO')) { capitulo = null; seccion = null }
    else if (h.startsWith('CAPÍTULO')) { capitulo = h; seccion = null }
    else seccion = h
  }
  let texto = a.texto.replace(NOISE, ' ').replace(/\s+/g, ' ').trim()
  const m = texto.match(HEAD)
  pending = m ? m[1] : ''
  if (m) texto = texto.slice(0, m.index).trim()
  if (a.num === 169) { // el extractor metió todas las disposiciones dentro del art. 169
    const [art, ...disp] = texto.split(DISP)
    texto = art.trim()
    for (const d of disp) {
      const nombre = d.match(/^Disposición \p{L}+(?: \p{L}+)?(?=\.)/u)?.[0]
      assert(nombre, `Disposición sin nombre: ${d.slice(0, 60)}`)
      disposiciones.push({ nombre, texto: d.slice(nombre.length + 1).trim() })
    }
  }
  articulos.push({ num: a.num, titulo: a.titulo, capitulo, seccion, texto })
}

fs.writeFileSync(OUT, JSON.stringify({ articulos, disposiciones }, null, 2))
console.log(`✓ ${articulos.length} artículos, ${disposiciones.length} disposiciones → ${OUT}`)

// Self-check
assert.equal(articulos.length, 169)
assert.equal(disposiciones.length, 15) // 4 adicionales + 9 transitorias + derogatoria + final
for (const a of articulos) {
  assert(!/NORMATIVA PARA INGRESO|TÍTULO [IVX]|CAPÍTULO [A-Z]|Sección \d\.ª|Disposición adicional primera\./.test(a.texto), `Ruido en art. ${a.num}`)
  assert(a.texto.length > 30, `Art. ${a.num} demasiado corto`)
}
assert.equal(articulos[14].seccion?.startsWith('Sección 1.ª'), true) // art. 15
assert.equal(articulos[13].seccion, null)                            // art. 14 fuera de secciones
assert(articulos[168].texto.endsWith('artículo 116.'))
console.log('✓ Self-check passed')
