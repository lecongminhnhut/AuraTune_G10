const palettes = {
  aurora: { depth: '#191025', shade: '#46206d', light: '#b68df2', highlight: '#ffc9a8' },
  night: { depth: '#0b1220', shade: '#233765', light: '#86a5ff', highlight: '#dbb5ec' },
  ocean: { depth: '#0a2029', shade: '#145262', light: '#70d7cb', highlight: '#cdedd6' },
  rose: { depth: '#260f24', shade: '#71294b', light: '#f17fac', highlight: '#ffcbb9' },
  sunset: { depth: '#271319', shade: '#7d3e34', light: '#faa171', highlight: '#ffe2b0' },
  forest: { depth: '#0d201e', shade: '#24594a', light: '#92d2ae', highlight: '#e4efbd' },
  violet: { depth: '#150e30', shade: '#452962', light: '#b99aee', highlight: '#e7bcee' },
}
const paletteNames = Object.keys(palettes)

function artworkSeed(identity) {
  let hash = 0
  for (const character of identity) hash = (Math.imul(hash, 31) + character.codePointAt(0)) >>> 0
  return hash
}

export function artworkDesign({ kind, entityId, title, description, variant }) {
  const seed = artworkSeed(`${kind}/${entityId ?? ''}/${title ?? ''}`)
  const text = `${title ?? ''} ${description ?? ''}`.normalize('NFKD').toLowerCase()
  const quiet = /\b(chill|focus|lofi|lo-fi|ambient)\b/.test(text)
  const playlistMood = kind === 'playlist' && quiet
  const paletteName = variant && variant !== 'aurora' && Object.hasOwn(palettes, variant) ? variant
    : playlistMood ? 'ocean' : paletteNames[seed % paletteNames.length]
  return {
    palette: palettes[paletteName],
    seed,
    tilt: (seed % 25) - 12,
    layout: playlistMood ? 'glass' : ['fold', 'ribbons'][Math.floor(seed / 13) % 2],
  }
}

export function artworkUrl(value) {
  if (typeof value !== 'string') return null
  const url = value.trim()
  return /^(?:https?:\/\/[^/]|\/(?!\/)|blob:|data:image\/)/i.test(url) ? url : null
}

export const firstArtworkUrl = (...values) => values.map(artworkUrl).find(Boolean) ?? null

export function playlistArtworkSources(playlist, tracks = playlist?.songs ?? []) {
  const images = new Set()
  for (const candidate of [...(playlist?.artwork_sources ?? []), ...tracks]) {
    const url = typeof candidate === 'string' ? artworkUrl(candidate)
      : firstArtworkUrl(candidate?.coverUrl, candidate?.coverArt, candidate?.cover_url, candidate?.artwork, candidate?.image_url)
    if (url) images.add(url)
    if (images.size === 8) break
  }
  return [...images]
}
