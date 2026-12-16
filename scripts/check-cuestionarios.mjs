import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../lib/data/cuestionarios.json'), 'utf8'))

for (const c of data) {
  const nums = c.preguntas.map(q => q.num).sort((a, b) => a - b)
  const max = nums.at(-1)
  const numSet = new Set(nums)

  const missing = []
  for (let i = 1; i <= max; i++) if (!numSet.has(i)) missing.push(i)

  const duplicates = nums.filter((n, i) => nums.indexOf(n) !== i)

  const noAnswer = c.preguntas.filter(q => !q.correcta)
  const fewOpts  = c.preguntas.filter(q => Object.keys(q.opciones).length < 4)

  console.log(`\n── ${c.convocatoria} · Modelo ${c.modelo} · ${c.fecha}`)
  console.log(`   Total preguntas: ${c.preguntas.length}  |  Número más alto: ${max}`)
  console.log(`   Faltantes (1..${max}): ${missing.length ? missing.join(', ') : 'ninguno'}`)
  console.log(`   Duplicados: ${duplicates.length ? duplicates.join(', ') : 'ninguno'}`)
  console.log(`   Sin respuesta en plantilla: ${noAnswer.length ? noAnswer.map(q => q.num).join(', ') : 'ninguno'}`)
  console.log(`   Con < 4 opciones: ${fewOpts.length ? fewOpts.map(q => q.num).join(', ') : 'ninguno'}`)
}
