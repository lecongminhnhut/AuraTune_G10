// Group 020 (Home and Charts): pure selection rules for the Home sections and the Charts page.

export const HOME_PREVIEW_LIMIT = 5
export const RECENT_TRACK_LIMIT = 4
export const CHART_LIMIT = 20

export const CHART_PERIODS = [
  { id: 'day', label: 'Ngày', phrase: 'trong 24 giờ qua' },
  { id: 'week', label: 'Tuần', phrase: 'trong 7 ngày qua' },
  { id: 'month', label: 'Tháng', phrase: 'trong 30 ngày qua' },
]
export const DEFAULT_CHART_PERIOD = 'week'

export const parseChartPeriod = (value) => (CHART_PERIODS.some((period) => period.id === value) ? value : DEFAULT_CHART_PERIOD)

// Distinct playable tracks from the listener's history, newest first (023-FR-002..FR-004).
// The history list is kept newest first; a repeated track stays at its most recent position.
export function selectRecentTracks(history, { findTrack, isPlayable, limit = RECENT_TRACK_LIMIT } = {}) {
  const seen = new Set()
  const tracks = []
  for (const entry of history ?? []) {
    const id = String(entry?.trackId ?? '')
    if (!id || seen.has(id)) continue
    seen.add(id)
    const track = findTrack(id)
    if (!track || !isPlayable(track.id)) continue
    tracks.push(track)
    if (tracks.length === limit) break
  }
  return tracks
}

// Ranked API songs as playable tracks with their period play count (024-FR-006, FR-009).
// `toTrack` maps an API song to a track; the catalog copy is preferred when it is known.
// When the chart fell back to all-time plays (`rankedBy` 'total'), those plays are shown.
export function selectChartTracks(items, { toTrack, findTrack, isPlayable, rankedBy = 'period' }) {
  return (items ?? [])
    .map((item) => {
      const mapped = toTrack(item)
      if (!mapped) return null
      const known = findTrack(mapped.id)
      const plays = rankedBy === 'total' ? item.total_play_count : item.play_count
      return { ...(known ?? mapped), playCount: Number(plays) || 0, rank: item.rank }
    })
    .filter((track) => track && isPlayable(track.id))
}

// The album's playable tracks in album order (025-FR-007, FR-008).
export function selectAlbumTracks(album, { findTrack, isPlayable }) {
  return (album?.trackIds ?? [])
    .map((id) => findTrack(String(id)))
    .filter((track) => track && isPlayable(track.id))
}

// API album -> AlbumCard props.
export const toAlbumCard = (album) => ({
  id: String(album.id),
  title: album.title ?? '',
  coverArt: album.cover_url ?? null,
  cover: 'aurora',
  releaseDate: album.release_date ?? '',
  artistId: album.artist?.id ?? null,
  artistName: album.artist?.name ?? '',
  trackIds: (album.track_ids ?? []).map(String),
})

// API artist -> ArtistCard props.
export const toArtistCard = (artist) => ({
  id: String(artist.id),
  name: artist.name ?? '',
  imageUrl: artist.image_url ?? null,
  playCount: Number(artist.play_count) || 0,
})

// Genre chips for the Charts page: the app taxonomy first, then genres found in the catalog
// that the taxonomy does not name (database text is not rewritten).
export const genreKey = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')

export function chartGenreOptions(taxonomy, tracks) {
  const options = (taxonomy ?? []).map((genre) => ({ id: genre.id, name: genre.name }))
  const known = new Set(options.map((option) => genreKey(option.id)))
  for (const track of tracks ?? []) {
    const key = genreKey(track.genre)
    if (!key || known.has(key)) continue
    known.add(key)
    options.push({ id: String(track.genre).trim(), name: String(track.genre).trim() })
  }
  return options
}

// Genre chips for the Charts page from the chart API's `genres` (genres that have available
// tracks; the server merges spellings such as "Soul-RnB" into "R&B / Soul"). The genre in the
// address stays selectable while its chart loads or when it has no tracks.
export function chartGenreChips(apiGenres, selected = '') {
  const chips = (apiGenres ?? [])
    .filter((genre) => genre?.id)
    .map((genre) => ({ id: String(genre.id), name: String(genre.name || genre.id) }))
  const wanted = String(selected ?? '').trim()
  if (wanted && !chips.some((chip) => chip.id === wanted)) chips.push({ id: wanted, name: wanted })
  return chips
}

// Home shows a page-level error only when every section that loads data has failed (021-FR-008).
export const allSectionsFailed = (statuses) => statuses.length > 0 && statuses.every((status) => status === 'error')
