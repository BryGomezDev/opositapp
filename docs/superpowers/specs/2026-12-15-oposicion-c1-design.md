# Oposición C1 — Diseño de la aplicación

**Fecha:** 2026-12-15  
**Stack:** Next.js 16 + Tailwind + TypeScript + Anthropic SDK + pdf-parse v1  
**Entorno inicial:** localhost; Vercel free tier más adelante

---

## Contexto

Aplicación web para estudiar la oposición de Administración C1 (Comunidad de Madrid). El material fuente son PDFs locales:

- `Temario/Código ADVO/` — código electrónico BOE, 2233 páginas, ~30 normas, texto seleccionable
- `Cuestionarios/` — 9 convocatorias (OEP 2020–2025), cada una con Modelo A y Modelo B + plantilla de respuestas, texto seleccionable

Los datos se pre-generan en build time mediante scripts. La UI consume JSON estático. El progreso se guarda en localStorage (sin servidor).

---

## Arquitectura

### Estructura de ficheros

```
web/
├── scripts/                        ← se corren una vez antes de usar la app
│   ├── extract-constitucion.mjs    ← fase 1: extracción sin coste
│   ├── extract-temario.mjs
│   ├── extract-cuestionarios.mjs
│   ├── generate-preguntas.mjs      ← fase 2: llama a Claude
│   └── generate-resumenes.mjs
├── lib/
│   ├── data/                       ← JSON generados (no editar a mano)
│   │   ├── constitucion-raw.json   ← salida de fase 1
│   │   ├── temario-raw.json
│   │   ├── constitucion.json       ← salida de fase 2
│   │   ├── temario.json
│   │   └── cuestionarios.json
│   └── progress.ts                 ← helper de localStorage
└── app/
    ├── page.tsx                    ← Dashboard
    ├── constitucion/
    │   └── page.tsx                ← Test de artículos
    ├── temario/
    │   ├── page.tsx                ← Grid de normas
    │   └── [slug]/
    │       └── page.tsx            ← Resumen + mnemónico
    └── simulacros/
        ├── page.tsx                ← Lista de simulacros
        └── [id]/
            └── page.tsx            ← Simulacro completo
```

### Server vs Client Components

Las páginas son **Server Components** que importan JSON en build time. La interactividad (test, simulacro, marcar como estudiada, leer localStorage) se delega a **Client Components** con `'use client'`.

---

## Modelo de datos

### `lib/data/constitucion.json`

```ts
type Articulo = {
  num: number
  titulo: string        // nombre del Título (ej: "Título Preliminar")
  texto: string
  preguntas: Pregunta[]
}

type Pregunta = {
  id: string            // "const-{num}-{idx}"
  pregunta: string
  opciones: Record<"A"|"B"|"C"|"D", string>
  correcta: "A"|"B"|"C"|"D"
  explicacion: string
}
```

### `lib/data/temario.json`

```ts
type Norma = {
  slug: string          // "constitucion-espanola"
  seccion: number       // número § del PDF
  titulo: string
  resumen: string
  mnemonico: string
}
```

### `lib/data/cuestionarios.json`

```ts
type Cuestionario = {
  id: string            // "oep-2025-modelo-a"
  convocatoria: string  // "OEP 2025"
  modelo: "A" | "B"
  fecha: string         // "23/05/2026"
  preguntas: PreguntaExamen[]
}

type PreguntaExamen = {
  num: number
  pregunta: string
  opciones: Record<"A"|"B"|"C"|"D", string>
  correcta: "A"|"B"|"C"|"D"
}
```

### `lib/progress.ts` — shape del localStorage

```ts
type Progress = {
  constitucion: {
    respondidas: Record<string, "A"|"B"|"C"|"D">  // id → respuesta dada
    falladas: string[]                             // ids fallados
  }
  temario: {
    estudiadas: string[]                           // slugs marcados
  }
  simulacros: {
    resultados: Record<string, {
      fecha: string
      aciertos: number
      total: number
    }>
  }
}
```

Clave localStorage: `oposicion-progress`. El helper expone `getProgress()` y `saveProgress(p: Progress)`.

---

## Pipeline de scripts

### Fase 1 — Extracción (sin coste)

| Script | Entrada | Salida |
|---|---|---|
| `extract-constitucion.mjs` | PDF temario, primeras 50 páginas | `constitucion-raw.json` |
| `extract-temario.mjs` | PDF temario completo | `temario-raw.json` |
| `extract-cuestionarios.mjs` | Todos los PDFs de Cuestionarios/ | `cuestionarios.json` |

La extracción de cuestionarios parsea tanto el cuestionario como la plantilla de respuestas para cruzar las respuestas correctas. **Riesgo**: si la plantilla tiene las respuestas en formato burbuja o tabla no seleccionable, habrá que extraerlas manualmente en un JSON auxiliar.

### Fase 2 — Generación con Claude (coste único ~0.5€)

| Script | Entrada | Salida |
|---|---|---|
| `generate-preguntas.mjs` | `constitucion-raw.json` | `constitucion.json` (2 preguntas por artículo) |
| `generate-resumenes.mjs` | `temario-raw.json` | `temario.json` (resumen + mnemónico por norma) |

Ambos scripts son **idempotentes**: comprueban si el artículo/norma ya tiene datos generados en la salida y saltan esa llamada a Claude. Interrumpir y relanzar no genera coste doble.

### `package.json` scripts

```json
"extract": "node scripts/extract-constitucion.mjs && node scripts/extract-temario.mjs && node scripts/extract-cuestionarios.mjs",
"generate": "node scripts/generate-preguntas.mjs && node scripts/generate-resumenes.mjs",
"data": "npm run extract && npm run generate"
```

---

## Rutas e interacciones

### `/` — Dashboard

Server Component. Tres tarjetas de acceso (Constitución, Temario, Simulacros). Un Client Component hijo lee localStorage al montar y muestra stats:
- % artículos de la Constitución respondidos correctamente
- Nº de normas del temario marcadas como estudiadas
- Nº de simulacros completados + nota media

### `/constitucion` — Test de artículos

Client Component. Carga `constitucion.json`, baraja todas las preguntas, las recorre una a una:
1. Muestra pregunta + 4 opciones
2. Al seleccionar: resalta correcta (verde) e incorrecta elegida (rojo) + muestra explicación
3. Botón "Siguiente" → guarda respuesta en localStorage → siguiente pregunta
4. Al terminar todas: pantalla de resultados (% acierto, preguntas falladas)

### `/temario` — Grid de normas

Server Component + Client Component hijo. Grid de ~30 tarjetas con título de cada norma. El Client Component lee localStorage y resalta las normas ya estudiadas.

### `/temario/[slug]` — Norma individual

Server Component. Muestra resumen completo y mnemónico en destacado. Botón "Marcar como estudiada" es un Client Component que actualiza localStorage.

### `/simulacros` — Lista de simulacros

Server Component. Lista ordenada por fecha (más reciente primero) de todos los cuestionarios disponibles. Si el simulacro ya se completó, muestra la nota.

### `/simulacros/[id]` — Simulacro

Client Component. Muestra las 60 preguntas a la vez (formato examen real: puedes cambiar respuestas antes de entregar). Botón "Entregar" al final:
1. Calcula aciertos
2. Muestra nota + listado de preguntas falladas con respuesta correcta
3. Guarda resultado en localStorage

---

## Decisiones explícitas

| Decisión | Elección | Razón |
|---|---|---|
| Almacenamiento de datos | JSON importados en build time | Sin latencia, type-safe, sin servidor |
| Progreso | localStorage | Sin backend, suficiente para uso personal |
| Modelos A y B | Simulacros separados | Más preguntas disponibles, mantiene la experiencia de examen real |
| Organización temario | Una tarjeta por norma | ~30 unidades manejables, alineado con estructura del PDF |
| PDFs de 2019 | Excluidos | Escaneados (sin texto seleccionable), 8 convocatorias recientes son suficientes |
