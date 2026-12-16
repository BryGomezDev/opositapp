const SPLIT = /(?<!art[íi]culos?|apartados?|n[úu]meros?)\s(?=(?:\d+\.(?:ª)?|[a-z]\))\s[A-ZÁÉÍÓÚÑ¿])/

export default function TextoLegal({ texto }: { texto: string }) {
  const parrafos = texto.split(SPLIT)
  return (
    <div className="flex flex-col gap-3">
      {parrafos.map((p, i) => {
        const isNumOrdinal = /^\d+\.ª?\s/.test(p)
        const isLetra = /^[a-z]\)\s/.test(p)
        const hasMarker = isNumOrdinal || isLetra
        const marker = hasMarker ? p.split(/\s+/)[0] : null
        const rest = hasMarker ? p.slice(marker!.length).trim() : p
        return (
          <p
            key={i}
            className={`font-serif text-[18px] leading-[1.7] text-ink${hasMarker ? " pl-5" : ""}`}
          >
            {hasMarker && <b>{marker} </b>}
            {rest}
          </p>
        )
      })}
    </div>
  )
}
