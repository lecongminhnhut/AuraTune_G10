import { supabase as defaultSupabase } from '../../database/supabaseClient.js'
import { readPublicSongRows } from './publicSongRows.js'

const select = '*,song_id:song_id::text,albums:albums(album_id,title,release_date,image_url,artists:artists(artist_id,name))'
const relation = (value) => Array.isArray(value) ? value[0] ?? null : value ?? null

const mapTrack = (row, aiReason = null) => {
  const album = relation(row.albums)
  const artist = relation(row.artists) || relation(album?.artists)
  const artistId = row.artist_id ?? artist?.artist_id
  return {
    id: String(row.song_id),
    type: 'track',
    title: row.title ?? '',
    artist: row.artist ?? artist?.name ?? 'Unknown Artist',
    artist_id: artistId == null ? null : String(artistId),
    ...(row.artist_credits?.length ? { artist_credits: row.artist_credits } : {}),
    album: album?.title ?? null,
    album_id: row.album_id ? String(row.album_id) : null,
    genre: row.genre ?? null,
    release_date: album?.release_date ? String(album.release_date).slice(0, 10) : null,
    duration_seconds: row.duration == null ? null : Number(row.duration),
    play_count: row.total_plays == null ? null : Number(row.total_plays),
    cover_url: row.image_url ?? album?.image_url ?? null,
    ai_reason: aiReason,
  }
}

export function createSemanticCatalogRepository(client = defaultSupabase, { cacheTtlMs = client === defaultSupabase ? 45_000 : 0 } = {}) {
  let cachedRows = null
  let cacheExpiresAt = 0
  let inflightLoad = null
  const invalidateCache = () => {
    cachedRows = null
    cacheExpiresAt = 0
  }
  const load = async () => {
    if (cacheTtlMs > 0 && cachedRows && Date.now() < cacheExpiresAt) return cachedRows
    if (cacheTtlMs > 0 && inflightLoad) return inflightLoad
    const pending = readPublicSongRows(client, select).then((rows) => {
      if (cacheTtlMs > 0) {
        cachedRows = rows
        cacheExpiresAt = Date.now() + cacheTtlMs
      }
      return rows
    }).finally(() => {
      if (inflightLoad === pending) inflightLoad = null
    })
    if (cacheTtlMs > 0) inflightLoad = pending
    return pending
  }
  const filterCurrentlyPublic = async (items, getId) => {
    if (cacheTtlMs <= 0 || !items.length) return items
    const ids = [...new Set(items.map((item) => String(getId(item))))]
    const publicIds = new Set()
    const chunkSize = 100
    for (let offset = 0; offset < ids.length; offset += chunkSize) {
      const batch = ids.slice(offset, offset + chunkSize)
      const verifiedRows = await readPublicSongRows(
        client,
        '*,song_id:song_id::text',
        (query) => (typeof query.in === 'function' ? query.in('song_id', batch) : query),
      )
      for (const row of verifiedRows) publicIds.add(String(row.song_id))
    }
    if (cachedRows) {
      const checked = new Set(ids)
      cachedRows = cachedRows.filter((row) => !checked.has(String(row.song_id)) || publicIds.has(String(row.song_id)))
    }
    return items.filter((item) => publicIds.has(String(getId(item))))
  }
  const page = (items, limit, offset) => {
    const data = items.slice(offset, offset + limit)
    const hasMore = offset + data.length < items.length
    return { data, pagination: { limit, offset, next_offset: hasMore ? offset + data.length : null, has_more: hasMore } }
  }
  return {
    invalidateCache,
    async getArtistNames() {
      const rows = await client.from('artists').select('name')
      if (rows.error) throw rows.error
      return (rows.data ?? []).map((row) => row.name)
    },
    async getRows() {
      return load()
    },
    async hydrate(results, limit, offset, options = {}) {
      const preloadedRows = Array.isArray(options) ? options : options?.rows
      const rows = Array.isArray(preloadedRows) ? preloadedRows : await load()
      const byId = new Map(rows.map((row) => [String(row.song_id), row]))
      const mapped = results
        .map((item) => {
          const row = byId.get(String(item.id))
          return row ? mapTrack(row, item.ai_reason ?? null) : null
        })
        .filter(Boolean)
      const verified = await filterCurrentlyPublic(mapped, (item) => item.id)
      return page(verified, limit, offset)
    },
    async fallback({ q, limit, offset, rows: preloadedRows }) {
      const rows = Array.isArray(preloadedRows) ? preloadedRows : await load()
      const normalized = String(q).toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      const matched = rows
        .filter((row) => {
          const album = relation(row.albums)
          const artist = relation(row.artists) || relation(album?.artists)
          return `${row.title ?? ''} ${row.genre ?? ''} ${album?.title ?? ''} ${row.artist ?? artist?.name ?? ''}`
            .toLocaleLowerCase('vi-VN')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .includes(normalized)
        })
        .sort((a, b) => Number(b.total_plays ?? -Infinity) - Number(a.total_plays ?? -Infinity) || String(a.song_id).localeCompare(String(b.song_id), undefined, { numeric: true }))
        .map((row) => mapTrack(row, null))
      const verified = await filterCurrentlyPublic(matched, (item) => item.id)
      return page(verified, limit, offset)
    },
  }
}
