// Prototype: Constitution articles → Claude → test questions
// Run from C:\Oposiciones\web: node scripts/prototype-claude.mjs

import pdf from 'pdf-parse/lib/pdf-parse.js';
import Anthropic from '@anthropic-ai/sdk';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PDF_PATH = path.join(__dirname, '../../Temario/Código ADVO/442_Normativa_para_ingreso_en_el_Cuerpo_General_Administrativo_de_la_Administracion_del_Estado.pdf');
const ENV_PATH = path.join(__dirname, '../.env.local');

// Load API key from .env.local
const envContent = fs.readFileSync(ENV_PATH, 'utf8');
const apiKey = envContent.match(/ANTHROPIC_API_KEY='([^']+)'/)?.[1];
if (!apiKey) { console.error('No ANTHROPIC_API_KEY in .env.local'); process.exit(1); }

const client = new Anthropic({ apiKey });

// Extract text from first 50 pages (covers the Constitution)
const buf = fs.readFileSync(PDF_PATH);
console.log('Extrayendo texto del PDF...');
const data = await pdf(buf, { max: 50 });

// Isolate Constitution text
const constitutionStart = data.text.indexOf('Artículo 1.');
// Search for section end AFTER the constitution starts (it also appears in the TOC earlier)
const constitutionEnd = data.text.indexOf('Ley Orgánica 2/1979', constitutionStart);
const constitutionText = data.text.slice(constitutionStart, constitutionEnd > 0 ? constitutionEnd : undefined);

// Parse individual articles
const articleRegex = /Artículo (\d+)\.\s+([\s\S]*?)(?=Artículo \d+\.|$)/g;
const articles = [];
for (const match of constitutionText.matchAll(articleRegex)) {
  articles.push({ num: match[1], text: match[2].replace(/\n/g, ' ').trim() });
}

console.log(`Artículos extraídos: ${articles.length}`);
console.log(`Muestra: ${articles.slice(0,3).map(a => `Art.${a.num}`).join(', ')}\n`);

// Test with articles 1-5
const sample = articles.slice(0, 5);

console.log('Enviando a Claude...\n');

const prompt = `Eres un preparador de oposiciones para Administración C1 (Comunidad de Madrid).
Genera 2 preguntas tipo test por artículo de la Constitución Española.
Cada pregunta tiene 4 opciones (A, B, C, D) y solo una correcta.

Formato de respuesta ESTRICTO (JSON array):
[
  {
    "articulo": 1,
    "pregunta": "texto de la pregunta",
    "opciones": { "A": "...", "B": "...", "C": "...", "D": "..." },
    "correcta": "A",
    "explicacion": "breve explicación de por qué es correcta"
  }
]

Artículos:
${sample.map(a => `Artículo ${a.num}. ${a.text}`).join('\n\n')}`;

const response = await client.messages.create({
  model: 'claude-sonnet-4-6',
  max_tokens: 2000,
  messages: [{ role: 'user', content: prompt }],
});

const raw = response.content[0].text;

const jsonMatch = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').match(/\[[\s\S]*\]/);
if (!jsonMatch) { console.log('Respuesta raw:\n', raw); process.exit(1); }

const questions = JSON.parse(jsonMatch[0]);

console.log(`✓ Preguntas generadas: ${questions.length}\n`);
console.log('--- MUESTRA ---\n');
questions.slice(0, 3).forEach(q => {
  console.log(`Art. ${q.articulo}: ${q.pregunta}`);
  Object.entries(q.opciones).forEach(([k, v]) => console.log(`  ${k}) ${v}`));
  console.log(`  ✓ Correcta: ${q.correcta} — ${q.explicacion}\n`);
});

console.log(`Tokens: ${response.usage.input_tokens} input / ${response.usage.output_tokens} output`);
