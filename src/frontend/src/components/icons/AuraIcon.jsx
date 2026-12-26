import { glyphs } from './glyphs.js'

const aliases = { arrowLeft: 'chevronLeft', arrowRight: 'chevronRight', user: 'profile', x: 'close' }

export function AuraIconMaterials() {
  return (
    <svg className="aura-icon-materials" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="aura-metal-face" x1="0" x2=".88" y1="0" y2="1">
          <stop stopColor="#3c3550" /><stop offset=".42" stopColor="#17131f" /><stop offset=".71" stopColor="#0d0b16" /><stop offset="1" stopColor="#251337" />
        </linearGradient>
        <linearGradient id="aura-metal-rim" x1="0" x2=".62" y1="0" y2="1">
          <stop stopColor="#e1e5f6" /><stop offset=".39" stopColor="#a9a8c5" /><stop offset=".64" stopColor="#81839f" /><stop offset="1" stopColor="#bdc3e1" />
        </linearGradient>
        <linearGradient id="aura-ice-face" x1="0" x2=".85" y1="0" y2="1">
          <stop stopColor="#f0f2ff" /><stop offset=".45" stopColor="#ccd3ed" /><stop offset=".71" stopColor="#9ba7d0" /><stop offset="1" stopColor="#677fbf" />
        </linearGradient>
        <linearGradient id="aura-crimson-face" x1="0" x2=".9" y1="0" y2="1">
          <stop stopColor="#793047" /><stop offset=".44" stopColor="#371425" /><stop offset="1" stopColor="#180e19" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export default function AuraIcon({ name, size = 20, label, state, accent, notified = false, className = '', strokeWidth = 1.8, ...props }) {
  const key = aliases[name] ?? name
  const glyph = Object.hasOwn(glyphs, key) ? glyphs[key] : null
  if (!glyph) return null

  return (
    <svg {...props} viewBox="0 0 24 24" width={size} height={size} focusable="false"
      aria-hidden={label ? undefined : true} aria-label={label} role={label ? 'img' : undefined}
      className={`aura-icon ${className}`} data-aura-icon={key} data-icon-state={state}
      data-icon-accent={accent ?? glyph.tone} data-icon-ice={glyph.ice || undefined}
      fill="none" strokeWidth={Math.max(1.75, Math.min(2, strokeWidth))} strokeLinejoin="round" strokeLinecap="round">
      {glyph.body && <path className="aura-icon-face" d={glyph.body} fillRule="evenodd" />}
      {glyph.line && <path className="aura-icon-rim" d={glyph.line} />}
      {glyph.inlay && <path className="aura-icon-inlay" d={glyph.inlay} strokeWidth="1" />}
      {key === 'bell' && (notified || state === 'active') && <circle className="aura-icon-alert" cx="18.8" cy="5.6" r="2.4" strokeWidth="1" />}
    </svg>
  )
}
