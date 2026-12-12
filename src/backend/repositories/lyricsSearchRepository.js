import { supabase as defaultSupabase } from '../../database/supabaseClient.js'
import { mapLyricTrack, paginateLyricResults, rankLyricRows } from '../utils/lyricsSearch.js'
import { readPublicSongRows } from './publicSongRows.js'

const select = '*,song_id:song_id::text,albums:albums(album_id,title,release_date,image_url,artists:artists(artist_id,name))'
async function fetchCatalog(client, managedMediaReady) {
  const rows = await readPublicSongRows(client, select, (query) => query.not('lyrics', 'is', null))
  return rows.filter((row) => String(row.lyrics ?? '').trim() &&
    (managedMediaReady || (row.manager_ref ?? row.management_artist_id) == null))
}

export function createLyricsSearchRepository(client = defaultSupabase, { managedMediaReady = false } = {}) {
  return {
    refresh: () => fetchCatalog(client, managedMediaReady),
    async searchFallback({ query, limit = 20, offset = 0 }) {
      const ranked = rankLyricRows(await fetchCatalog(client, managedMediaReady), query)
      return paginateLyricResults(ranked.map(({ row, lyric }) => mapLyricTrack(row, lyric)), limit, offset)
    },
    async mapAiResults(items, pagination) {
      const catalog = await fetchCatalog(client, managedMediaReady)
      const byId = new Map(catalog.map((row) => [String(row.song_id), row]))
      const data = (items ?? []).map((item) => {
        const row = byId.get(String(item.id ?? item.song_id))
        return row ? mapLyricTrack(row, item.matched_lyric ?? item.lyric ?? null) : null
      }).filter(Boolean)
      return { data, pagination: pagination ?? paginateLyricResults(data, 20, 0).pagination }
    },
  }
}

export const lyricsSearchRepository = createLyricsSearchRepository()
