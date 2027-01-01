import { supabase as defaultSupabase } from '../../database/supabaseClient.js'
import { matchesSearchText, normalizeSearchText } from '../utils/searchNormalization.js'
import { readPublicSongRows } from './publicSongRows.js'
import { readArtistPlayStats } from './artistListeningRepository.js'
import { readPublicArtistIds } from './songCredits.js'

const GROUPS = ['tracks', 'artists', 'albums', 'playlists']
const SONG_COLUMNS = '*,song_id:song_id::text,albums:albums(album_id,title,release_date,image_url,artists:artists(artist_id,name))'

const toDate = (value) => value ? String(value).slice(0, 10) : null
const asNumber = (value) => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0
const relation = (value) => Array.isArray(value) ? value[0] ?? null : value ?? null

const fetchRows = async (client, table, select) => {
  if (!client) throw new Error('Catalog service is unavailable.')
  const result = await client.from(table).select(select)
  if (result.error) throw result.error
  return result.data ?? []
}

const mapTrack = (row) => {
  const album = relation(row.albums)
  const artist = relation(row.artists) || relation(album?.artists)
  const artistId = row.artist_id ?? artist?.artist_id
  return {
    id: String(row.song_id), type: 'track', title: row.title ?? '',
    artist: row.artist ?? artist?.name ?? 'Unknown Artist', artist_id: artistId == null ? null : String(artistId),
    ...(row.artist_credits?.length ? { artist_credits: row.artist_credits } : {}),
    album: album?.title ?? null, album_id: row.album_id ? String(row.album_id) : null,
    genre: row.genre ?? null, release_date: toDate(album?.release_date),
    duration_seconds: asNumber(row.duration), play_count: asNumber(row.total_plays),
    cover_url: row.image_url ?? album?.image_url ?? null,
  }
}

const mapArtist = (row) => {
  const user = relation(row.users)
  return { id: String(row.artist_id), type: 'artist', name: row.name ?? '', role: user?.role ?? 'artist', avatar_url: row.image_url ?? user?.avatar_url ?? null }
}

const mapAlbum = (row) => {
  const artist = relation(row.artists)
  const songs = Array.isArray(row.songs) ? row.songs : []
  const genres = [...new Set(songs.map((song) => song.genre).filter(Boolean))]
  return { id: String(row.album_id), type: 'album', title: row.title ?? '', artist: artist?.name ?? 'Unknown Artist', artist_id: row.artist_id ? String(row.artist_id) : null, genre: genres[0] ?? null, _genres: genres, release_date: toDate(row.release_date), cover_url: row.image_url ?? null }
}

const mapPlaylist = (row) => {
  const user = relation(row.users)
  const members = row.playlist_songs ?? []
  const coverTrackIds = [...members].sort((a, b) => (
    asNumber(a.sort_order) - asNumber(b.sort_order) || String(a.added_at ?? '').localeCompare(String(b.added_at ?? ''))
  )).slice(0, 24).map(({ song_id }) => song_id).filter(Boolean)
  return {
    id: String(row.playlist_id), type: 'playlist', title: row.name ?? '', description: row.description ?? null,
    owner: user?.display_name ?? user?.name ?? null, track_count: asNumber(row.playlist_songs?.length ?? row.track_count),
    cover_url: row.cover_url ?? null, cover: row.cover_key ?? 'aurora', _coverTrackIds: coverTrackIds,
  }
}

async function artworkBySongId(client, page, knownTracks) {
  const ids = [...new Set(page.flatMap(item => item._coverTrackIds ?? []))]
  if (!ids.length) return new Map()
  if (knownTracks) return new Map(knownTracks.map(track => [track.id, track.cover_url]))
  const batches = []
  for (let offset = 0; offset < ids.length; offset += 100) batches.push(ids.slice(offset, offset + 100))
  const results = await Promise.allSettled(batches.map(batch => readPublicSongRows(client, SONG_COLUMNS, query => query.in('song_id', batch))))
  return new Map(results.flatMap(result => result.status === 'fulfilled'
    ? result.value.map(row => [String(row.song_id), row.image_url ?? relation(row.albums)?.image_url])
    : []))
}

const sortItems = (items, sort) => {
  const copy = [...items]
  if (sort === 'title') copy.sort((a, b) => (a.title ?? a.name ?? '').localeCompare(b.title ?? b.name ?? '', 'vi'))
  if (sort === 'plays') copy.sort((a, b) => (b.play_count ?? 0) - (a.play_count ?? 0) || a.id.localeCompare(b.id))
  if (sort === 'newest') copy.sort((a, b) => (b.release_date ?? '').localeCompare(a.release_date ?? '') || b.id.localeCompare(a.id))
  return copy
}

const filterItems = (items, query, genre, releaseYear) => items.filter((item) => {
  const creditedNames = item.artist_credits?.map(credit => credit.name).join(' ') ?? ''
  const text = item.type === 'artist' ? item.name : item.type === 'playlist' ? item.title : `${item.title} ${item.artist} ${item.album ?? ''} ${creditedNames}`
  const matchesQuery = matchesSearchText(text, normalizeSearchText(query))
  const matchesGenre = !genre || item.genre === genre || item._genres?.includes(genre)
  const matchesYear = !releaseYear || item.release_date?.slice(0, 4) === String(releaseYear)
  return matchesQuery && matchesGenre && matchesYear
})

export function createSearchRepository(client = defaultSupabase) {
  return {
    async search({ q, type = 'all', limit = 20, offset = 0, genre, release_year: releaseYear, sort = 'relevance' }) {
      const need = type === 'all' ? GROUPS : [type]
      const groups = {}
      if (need.includes('tracks')) {
        const rows = await readPublicSongRows(client, SONG_COLUMNS)
        groups.tracks = rows.map(mapTrack)
      }
      if (need.includes('artists')) groups.artists = (await fetchRows(client, 'artists', 'artist_id:artist_id::text,name,image_url,users:user_id(role,avatar_url)')).map(mapArtist)
      if (need.includes('albums')) groups.albums = (await fetchRows(client, 'albums', 'album_id,title,artist_id,release_date,image_url,artists:artists(artist_id,name),songs!inner(genre)')).map(mapAlbum)
      if (need.includes('playlists')) groups.playlists = (await fetchRows(client, 'playlists', 'playlist_id:playlist_id::text,name,status,description,cover_url,cover_key,user_id_creator,users:user_id_creator(display_name,name),playlist_songs(song_id:song_id::text,sort_order,added_at)')).filter((row) => row.status === 'Public').map(mapPlaylist)

      const resultGroups = {}
      for (const group of need) {
        let matches = filterItems(groups[group] ?? [], q, genre, releaseYear)
        if (group === 'artists' && matches.length) {
          const visibleIds = await readPublicArtistIds(client, matches.map(artist => artist.id))
          matches = matches.filter(artist => visibleIds.has(artist.id))
          if (matches.length) {
            const { byArtist } = await readArtistPlayStats(client, [...visibleIds])
            matches = matches.map(artist => ({ ...artist, play_count: byArtist.get(artist.id)?.playCount ?? null }))
          }
        }
        resultGroups[group] = sortItems(matches, sort)
      }
      const ordered = need.flatMap((group) => resultGroups[group])
      const page = ordered.slice(offset, offset + limit)
      const hasMore = offset + page.length < ordered.length
      const covers = await artworkBySongId(client, page, groups.tracks)
      const data = page.map(({ _genres, _coverTrackIds, ...item }) => {
        if (!_coverTrackIds) return item
        const artwork_sources = [...new Set(_coverTrackIds.map(id => covers.get(String(id))).filter(Boolean))].slice(0, 8)
        return { ...item, artwork_sources }
      })
      return { data, pagination: { limit, offset, next_offset: hasMore ? offset + page.length : null, has_more: hasMore } }
    },
  }
}

export const searchRepository = createSearchRepository()
