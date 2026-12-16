# Prompt de corrección: ajustar la UI a las maquetas

Antes de usarlo, copia la carpeta `maquetas/` (7 archivos .html) a `C:\Oposiciones\web\docs\maquetas\`. Después pega todo lo que hay debajo de la línea en Claude Code.

---

En `docs/maquetas/` tienes el HTML de referencia de cada pantalla, con estilos inline (usan una sintaxis de plantilla como `{{...}}` y `<sc-for>`; ignórala, solo importan la estructura, los colores y los tamaños). El rediseño anterior se acerca, pero no coincide. Ajusta cada página a su maqueta con los tokens de Tailwind que ya definimos en `globals.css`. No cambies datos, lógica de puntuación ni localStorage, salvo lo indicado. Enséñame el diff página por página.

## Inicio (`app/page.tsx`, maqueta `Dashboard.html`)
- La barra de progreso de cada tarjeta va entre la cifra y el texto pequeño, no al final, y debe tener un relleno proporcional al progreso (`style={{width: pct + '%'}}`).
- El nombre de cada sección en la tarjeta de progreso va en mayúsculas pequeñas del color de la sección (`text-primary` / `text-temario` / `text-simulacro`), no en gris.
- Cada modo de estudio lleva a la derecha un enlace de acción con el color de su sección: "Continuar →", "Abrir →" y "Ver →".

## Test (`app/constitucion`, maqueta `Test.html`)
- La pregunta y sus opciones van dentro de una tarjeta blanca (`bg-surface border border-line rounded-2xl p-7`), y la explicación queda dentro de esa misma tarjeta, al final, en `bg-paper rounded-xl`.
- Arriba, en una línea: "Pregunta N de 338" a la izquierda y "X correctas · Y falladas" a la derecha (correctas en `text-ok`, falladas en `text-error`). Debajo, una barra fina con relleno proporcional.
- Después de responder, las opciones que no son ni la correcta ni la elegida no se atenúan: se quedan en blanco con texto `text-ink-soft`.
- Las etiquetas "✓ Correcta" y "✗ Tu respuesta" van alineadas a la derecha de la opción (`ml-auto`), no pegadas al texto.
- Los botones van alineados a la derecha: uno secundario "Ver artículo completo" (enlaza a la norma § 2 del temario; si no es trivial, omítelo) y uno principal "Siguiente pregunta →".

## Temario (`app/temario`, maqueta `Temario.html`)
- El subtítulo debe decir "65 normas · N estudiadas", con N leído de localStorage.
- En las tarjetas de normas ya estudiadas, la insignia "✓ Estudiada" va arriba a la derecha (`bg-ok-soft text-ok rounded-full text-xs`).

## Detalle de norma (`app/temario/[slug]`, maqueta `Norma.html`)
- El resumen va dentro de una tarjeta blanca, igual que en la maqueta.
- Parte el resumen en bloques. Antes de cada "TÍTULO …" (preliminar, I, II…) pon un subtítulo `h3 font-serif font-semibold`, y deja el texto que lo sigue como párrafo propio. Hazlo con una función pequeña que divida por `/(?=T[ÍI]TULO\s)/`. Si una norma no contiene "TÍTULO", deja un solo párrafo.
- "Marcar como estudiada" es el botón principal (`bg-temario text-white`). Cuando ya está marcada, pasa a "✓ Estudiada", con estilo secundario y la opción de desmarcarla.
- El texto de la regla mnemotécnica va más oscuro (`text-[#3D2E00]`), y solo el título "REGLA MNEMOTÉCNICA" en `text-memo`.
- Al final añade navegación: "← Volver al temario" y "§ siguiente →", que enlaza a la norma siguiente según el orden del JSON.

## Examen (`app/simulacros/[id]`, maqueta `Examen.html`)
- La barra fija tiene que ocupar todo el ancho de la ventana (`sticky top-0 w-full bg-surface border-b border-line`) y quedar por encima del título, fuera de la columna de preguntas. El título "OEP 2025 — Modelo A" y la fecha van debajo, dentro del contenido.
- Las opciones sin marcar van en blanco (`bg-surface border border-line`), no en `bg-paper`.
- Cada tarjeta de pregunta tiene `id="p-N"` y un botón "⚑ Revisar luego" arriba a la derecha que guarda el estado "a revisar" (en el estado del examen; no hace falta persistirlo).
- Panel lateral: título "Ir a la pregunta", una leyenda (Respondida / A revisar / En blanco), 6 columnas, botones de 40 px de alto, `max-h-[520px] overflow-y-auto`, `sticky top-24`. Las respondidas van en `bg-primary text-white`, las de revisar en `bg-memo-soft border-[#C99A2E] text-memo` y las que están en blanco con borde `border-line-strong`. Cada botón hace scroll a `#p-N`.
- En la barra fija, añade "· N a revisar" junto a "N de 105 respondidas".

## Resultado tras entregar (maqueta `Resultado.html`)
- Compruébalo y ajústalo a la maqueta: tarjeta con la nota grande, barra apilada de aciertos, fallos y en blanco, filtros en forma de píldora y una tarjeta por cada pregunta corregida. Las preguntas en blanco se muestran como "○ En blanco" en gris, no en rojo.

## Aparte del diseño: revisa los datos de los simulacros (no lo arregles todavía, solo infórmame)
En el panel del examen OEP 2025 Modelo A faltan los números 24, 64, 72 y 91, y la numeración llega hasta 110, mientras que la cabecera dice "105 preguntas". Escribe un script pequeño (`scripts/check-cuestionarios.mjs`) que, para cada cuestionario de `lib/data/cuestionarios.json`, muestre:
- el total de preguntas y el número más alto;
- los números que faltan en la secuencia 1..máximo;
- los números duplicados;
- las preguntas sin respuesta en la plantilla, o con menos de 4 opciones.

Enséñame la salida. Sospecho que la extracción del PDF se ha saltado o ha fusionado algunas preguntas, o que la numeración incluye preguntas de reserva, pero no lo sé. Lo decidiremos con la salida delante.

## Comprobar
- `npx tsc --noEmit` sin errores.
- Abre cada página junto a su maqueta y dime cualquier diferencia que hayas dejado a propósito.
