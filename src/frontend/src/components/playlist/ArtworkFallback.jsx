import { useId } from 'react'

function Glass({ material, light, seed }) {
  const skew = seed % 42
  return (
    <>
      <path d={`M17 216 164 ${91 + skew} 289 148 154 293Z`} fill={material} stroke={light} strokeOpacity=".4" />
      <path d="M17 216 154 293 289 148 288 172 155 315 19 238Z" fill={light} fillOpacity=".13" stroke={light} strokeOpacity=".33" />
      <path d={`M38 164 155 ${45 + skew} 278 108 170 250Z`} fill={material} stroke={light} strokeOpacity=".67" />
      <path d="M38 164 170 250 278 108 276 128 171 272 40 184Z" fill={light} fillOpacity=".18" stroke={light} strokeOpacity=".46" />
      <path d={`m73 111 91 ${-89 + skew} 86 47-79 108Z`} fill={material} fillOpacity=".79" stroke={light} strokeOpacity=".85" />
      <path d="M59 168 171 236 262 118M30 223l125 74 122-135M87 109l84 60 64-88" fill="none" stroke={light} strokeOpacity=".35" />
    </>
  )
}

function Ribbons({ material, light, seed, vertical = false }) {
  const top = 33 + seed % 49
  const bottom = 231 + seed % 28
  return (
    <g transform={vertical ? 'rotate(78 160 160)' : undefined}>
      {Array.from({ length: 8 }, (_, index) => {
        const offset = index * 11
        const path = `M-42 ${bottom + offset}C47 ${bottom + offset} 56 ${64 + offset} 135 ${86 + offset}S236 ${top + offset} 353 ${92 + offset}L353 ${106 + offset}C239 ${top + 13 + offset} 177 ${113 + offset} 131 ${99 + offset}S50 ${bottom + 15 + offset}-42 ${bottom + 14 + offset}Z`
        return <path key={index} d={path} fill={material} fillOpacity={.91 - index * .06} stroke={light} strokeOpacity={.77 - index * .066} strokeWidth={index === 0 ? 1.1 : .7} />
      })}
    </g>
  )
}

function Fold({ material, light, seed }) {
  const edge = 115 + seed % 46
  return (
    <>
      <path d={`M-36 239C53 186 78 257 147 208S234 ${edge} 355 111L355 213C236 218 205 308 121 316S24 285-36 332Z`} fill={material} stroke={light} strokeOpacity=".25" />
      <path d={`M-32 170C68 98 71 ${edge + 118} 163 182S211 42 356 39L356 147C221 148 240 268 132 264S22 234-32 273Z`} fill={material} stroke={light} strokeOpacity=".59" />
      <path d={`M-22 103C68 38 101 ${edge + 21} 170 105S234-10 351-14V57C231 43 241 189 161 204S37 153-22 194Z`} fill={material} stroke={light} strokeOpacity=".68" />
      <path d={`M-17 175C62 115 82 ${edge + 110} 162 185S218 48 344 50M-16 109C65 51 105 ${edge + 26} 172 110S243-3 343-3`} fill="none" stroke={light} strokeOpacity=".5" />
      <path d="M84 144c28 16 51 25 81 16m-54 13c21 8 37 8 56 1m-88 74c31 6 49 7 75 2m-24 20c25-1 45-9 66-23" fill="none" stroke={light} strokeWidth="1.25" strokeOpacity=".28" />
    </>
  )
}

export default function ArtworkFallback({ kind, design }) {
  const id = useId()
  const { palette, seed, tilt, layout } = design
  const material = `url(#${id}-material)`
  const shouldFold = kind === 'genre' || (kind === 'playlist' && layout === 'fold')
  const shouldGlass = kind === 'album' || (kind === 'playlist' && layout === 'glass')

  return (
    <svg className="artwork-illustration" viewBox="0 0 320 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-light`} cx={`${57 + seed % 19}%`} cy="27%" r="77%">
          <stop stopColor={palette.shade} />
          <stop offset="1" stopColor={palette.depth} />
        </radialGradient>
        <linearGradient id={`${id}-material`} x1="4%" y1="96%" x2="88%" y2="8%">
          <stop stopColor={palette.depth} />
          <stop offset=".26" stopColor={palette.shade} />
          <stop offset=".51" stopColor={palette.light} stopOpacity=".77" />
          <stop offset=".63" stopColor={palette.highlight} stopOpacity=".64" />
          <stop offset=".75" stopColor={palette.shade} />
          <stop offset="1" stopColor={palette.light} />
        </linearGradient>
        <pattern id={`${id}-grain`} width="9" height="9" patternUnits="userSpaceOnUse">
          <path d="M1 2h.8M5 6h.5M8 3h.6" stroke={palette.highlight} strokeOpacity=".18" strokeWidth=".6" />
        </pattern>
      </defs>
      <rect width="320" height="320" fill={`url(#${id}-light)`} />
      <path d="M0 63 320 19M0 92l320-40M0 121l320-36M0 293l320-46M0 317l320-42" stroke={palette.light} strokeOpacity=".10" fill="none" />
      <g transform={`rotate(${kind === 'album' ? tilt - 9 : tilt} 160 160)`}>
        {shouldFold ? <Fold material={material} light={palette.highlight} seed={seed} />
          : shouldGlass ? <Glass material={material} light={palette.highlight} seed={seed} />
            : <Ribbons material={material} light={palette.highlight} seed={seed} vertical={kind === 'artist'} />}
      </g>
      <rect width="320" height="320" fill={`url(#${id}-grain)`} />
    </svg>
  )
}
