import { useId } from 'react'
import { categoryScenes } from './categoryScenes.jsx'

const stars = [
  [26, 45, .9, .74], [36, 78, .66, .61], [49, 112, .8, .54], [59, 36, .54, .48], [71, 51, .8, .55],
  [178, 28, .88, .74], [153, 53, .7, .47], [196, 51, 1.05, .78], [215, 86, .84, .69], [208, 39, .69, .51],
  [32, 188, .75, .67], [65, 207, 1.02, .6], [180, 196, .64, .5], [207, 181, .98, .8], [229, 150, .67, .55],
]

export const hasCategoryArt = category => Object.hasOwn(categoryScenes, category)

export function genreArt(id) {
  if (hasCategoryArt(id)) return id
  if (/jazz|blues/i.test(id)) return 'jazz'
  if (/soul|funk|rnb/i.test(id)) return 'rnb'
  if (/rap|hip.?hop/i.test(id)) return 'hiphop'
  if (/rock|metal|punk|hardcore/i.test(id)) return 'rock'
  if (/electro|edm|house|techno|trance|hardstyle|dubstep|brostep|bass|synthwave/i.test(id)) return 'electronic'
  if (/cinematic|soundtrack|classical|orchestral|ballad|bolero|codien/i.test(id)) return 'ballad'
  if (/lofi/i.test(id)) return 'lofi'
  if (/ambient|acoustic|instrumental|folk|indie/i.test(id)) return 'indie'
  if (/pop/i.test(id)) return 'vpop'
  return 'collection'
}

export default function AuraCategoryArt({ category, label, className = '' }) {
  const id = useId()
  const scene = hasCategoryArt(category) ? categoryScenes[category] : categoryScenes.collection
  const { Foreground, tone, light, depth } = scene
  const ids = { sky: `${id}-sky`, metal: `${id}-metal`, glass: `${id}-glass`, mist: `${id}-mist`, edge: `${id}-edge` }
  const gradients = Object.fromEntries(Object.entries(ids).map(([key, value]) => [key, `url(#${value})`]))

  return (
    <svg viewBox="0 0 240 240" className={`aura-category-art ${className}`} aria-hidden={label ? undefined : true} role={label ? 'img' : undefined}
      aria-label={label} focusable="false" data-aura-category={hasCategoryArt(category) ? category : 'collection'}
      data-artwork-kind="genre" style={{ '--art-glow': tone }}>
      <defs>
        <radialGradient id={ids.sky} cx=".51" cy=".44" r=".65">
          <stop stopColor={depth} /><stop offset=".64" stopColor="#0d0b16" /><stop offset="1" stopColor="#07070d" />
        </radialGradient>
        <linearGradient id={ids.metal} x1=".1" y1="0" x2=".9" y2="1">
          <stop stopColor="#e1e5fb" /><stop offset=".19" stopColor="#686785" /><stop offset=".29" stopColor="#222031" />
          <stop offset=".47" stopColor="#0b0b15" /><stop offset=".64" stopColor="#343049" /><stop offset=".83" stopColor="#151321" /><stop offset="1" stopColor="#8892b8" />
        </linearGradient>
        <linearGradient id={ids.glass} x1=".22" y1=".04" x2=".85" y2="1">
          <stop stopColor={tone} /><stop offset=".3" stopColor={depth} /><stop offset=".51" stopColor="#17131f" /><stop offset=".76" stopColor={depth} /><stop offset="1" stopColor="#0d0b16" />
        </linearGradient>
        <radialGradient id={ids.mist}>
          <stop stopColor={tone} stopOpacity=".63" /><stop offset=".59" stopColor={tone} stopOpacity=".25" /><stop offset="1" stopColor={tone} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={ids.edge} r=".7"><stop offset=".7" stopColor="#07070d" stopOpacity="0" /><stop offset="1" stopColor="#07070d" stopOpacity=".88" /></radialGradient>
      </defs>
      <path fill={gradients.sky} d="M0 0h240v240H0z" />
      <ellipse cx="127" cy="101" rx="108" ry="88" fill={gradients.mist} opacity=".5" />
      <path d="M30 190c44-9 57-8 101-6 24 1 43-2 78-9m-199 25c62-6 105 13 196-3M26 56l32-15m147 139 20-13" fill="none" stroke={tone} strokeOpacity=".22" />
      {stars.map(([cx, cy, r, opacity]) => <circle key={cx} cx={cx} cy={cy} r={r} opacity={opacity} fill={light} />)}
      <Foreground {...gradients} tone={tone} light={light} />
      <path d="M0 0h240v240H0z" fill={gradients.edge} />
    </svg>
  )
}
