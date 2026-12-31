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
export function toArtistCard(artist) {
  const plays = artist.play_count == null ? null : Number(artist.play_count)
  return {
    id: String(artist.id),
    name: artist.name ?? '',
    imageUrl: artist.image_url ?? null,
    playCount: Number.isSafeInteger(plays) && plays >= 0 ? plays : null,
  }
}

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

// "See all" pages opened from the Home section headings (item 11).
export const SEE_ALL_PATHS = {
  newAlbums: '/albums/new',
  forYouPlaylists: '/playlists/for-you',
  genres: '/genres',
  artists: '/charts?view=artists',
}
// The backend caps list endpoints at 50 items.
export const SEE_ALL_LIMIT = 50

// Public playlist from GET /playlists -> PlaylistCard props.
export const toPlaylistCard = (playlist) => ({
  id: String(playlist.id),
  title: playlist.title || playlist.name || '',
  description: playlist.description || '',
  cover: playlist.cover || 'aurora',
  ...(playlist.coverUrl || playlist.cover_url || playlist.image_url ? { coverUrl: playlist.coverUrl || playlist.cover_url || playlist.image_url } : {}),
  trackIds: playlist.trackIds || (playlist.songs || []).map((song) => String(song.song_id ?? song.id)),
})

export const CATALOG_MIX_PRESETS = [
  { title: 'Khám phá hôm nay', description: 'Một vài bài hát được chọn ngẫu nhiên từ catalog AuraTune.', cover: 'aurora', artCategory: 'travel_commute' },
  { title: 'Nghe thêm một chút', description: 'Tuyển tập thay đổi theo catalog nhạc hiện có.', cover: 'ocean', artCategory: 'chill' },
  { title: 'Giai điệu bất ngờ', description: 'Những bài hát khác đang có trong kho nhạc.', cover: 'violet', artCategory: 'focus' },
  { title: 'Nhịp điệu mới', description: 'Một lựa chọn ngẫu nhiên khác từ catalog AuraTune.', cover: 'sunset', artCategory: 'energetic' },
  { title: 'Ngẫu hứng mỗi ngày', description: 'Thêm vài giai điệu đang có trong kho nhạc.', cover: 'forest', artCategory: 'collection' },
]
export const CATALOG_MIX_SIZE = 5

const shuffled = (items, random) => {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result
}

// Catalog mixes (#85): shown in "Tuyển tập dành cho bạn" when there is no public playlist.
// `formatDuration` turns the mix's total seconds into its label.
export function buildCatalogMixes(tracks, { random = Math.random, durationOf = () => 0, formatDuration = () => '' } = {}) {
  return CATALOG_MIX_PRESETS.map((preset, index) => {
    const selected = shuffled(tracks ?? [], random).slice(0, CATALOG_MIX_SIZE)
    return {
      ...preset,
      id: `home-pick-${index}`,
      trackIds: selected.map((track) => track.id),
      songs: selected,
      count: selected.length,
      duration: formatDuration(selected.reduce((sum, track) => sum + durationOf(track), 0)),
    }
  }).filter((playlist) => playlist.count > 0)
}

// Address of a catalog mix: the recommended-playlist page reads the track ids and title from the query.
export const catalogMixPath = (playlist) => `/playlist/recommended?${new URLSearchParams({ ids: playlist.trackIds.join(','), title: playlist.title })}`
