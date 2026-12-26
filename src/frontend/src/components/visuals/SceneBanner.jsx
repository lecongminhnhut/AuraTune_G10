import { paletteStyle, useCoverPalette } from './coverPalette.js'
import { useVisualPreferences } from './visualPreferences.js'

export default function SceneBanner({ artwork, className = '', children }) {
  const { quality } = useVisualPreferences()
  const palette = useCoverPalette(quality !== 'off' ? artwork : null)
  return (
    <section data-aura-banner className={`aura-detail-hero overflow-hidden ${className}`} style={artwork && quality !== 'off' ? paletteStyle(palette) : undefined}>
      {children}
    </section>
  )
}
