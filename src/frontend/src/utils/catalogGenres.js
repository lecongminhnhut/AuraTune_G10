import { genres as taxonomy } from '../config/genres.js'
import { genreKey } from './homeSections.js'

// One genre rule for the Explore page and the "Tất cả thể loại" page (same rule as the
// backend chart genres): a catalog text that is a spelling of a taxonomy genre belongs to
// that genre; any other text is its own genre, keyed by genreKey ("Jazz" -> "jazz").

const byKey = new Map()
for (const genre of taxonomy) {
  for (const spelling of [genre.id, genre.name, ...(genre.aliases ?? [])]) byKey.set(genreKey(spelling), genre)
}
const taxonomyOrder = new Map(taxonomy.map((genre, index) => [genre.id, index]))

// { id, name, taxonomy } for a genre text, or null when the text is empty.
export function catalogGenre(value) {
  const key = genreKey(value)
  if (!key) return null
  const known = byKey.get(key)
  if (known) return { id: known.id, name: known.name, taxonomy: known }
  return { id: key, name: String(value).trim().replace(/\s+/g, ' '), taxonomy: null }
}

// The genre id of a track or address value; '' when it has none.
export const catalogGenreId = (value) => catalogGenre(value)?.id ?? ''

// Every genre that has at least one track: taxonomy genres first in taxonomy order, then the
// others by track count (most first) and name. Each entry carries its track count.
export function listCatalogGenres(tracks) {
  const found = new Map()
  for (const track of tracks ?? []) {
    const genre = catalogGenre(track?.genre)
    if (!genre) continue
    const entry = found.get(genre.id) ?? {
      id: genre.id,
      name: genre.name,
      description: genre.taxonomy?.description ?? '',
      cover: genre.taxonomy?.cover,
      inTaxonomy: Boolean(genre.taxonomy),
      songCount: 0,
    }
    entry.songCount += 1
    found.set(genre.id, entry)
  }
  return [...found.values()].sort((a, b) => (taxonomyOrder.get(a.id) ?? Infinity) - (taxonomyOrder.get(b.id) ?? Infinity)
    || b.songCount - a.songCount || a.name.localeCompare(b.name, 'vi'))
}

// Address of a genre on the Explore page.
export const genreExplorePath = (genre) => `/explore?genre=${encodeURIComponent(genre.id)}`
