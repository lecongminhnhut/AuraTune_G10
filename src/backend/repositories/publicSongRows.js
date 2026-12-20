import { isPublicSong } from './catalogRepository.js'
import { addSongCredits } from './songCredits.js'

const missingPublicView = (error) => error?.code === 'PGRST205' || error?.code === '42P01'

export async function readPublicSongRows(client, select, filterSongs = (query) => query) {
  if (!client) throw new Error('Catalog service is unavailable.')
  const read = async (table, columns) => {
    const pageSize = 500
    const rows = []
    for (let offset = 0; ; offset += pageSize) {
      let query = client.from(table).select(columns)
      if (table === 'songs') query = filterSongs(query)
      if (typeof query.order === 'function') query = query.order(table === 'songs' ? 'song_id' : 'id', { ascending: true })
      const paged = typeof query.range === 'function'
      const result = await (paged ? query.range(offset, offset + pageSize - 1) : query)
      if (result.error) throw result.error
      rows.push(...(result.data ?? []))
      if (!paged || (result.data ?? []).length < pageSize) return rows
    }
  }
  let songs
  try {
    songs = await read('songs', `${select},management_artist_id:management_artist_id::text`)
  } catch (error) {
    if (error?.code !== '42703') throw error
    songs = await read('songs', select)
  }
  let publicArtistIds = new Set()
  if (songs.some((song) => song.management_artist_id != null)) {
    try {
      publicArtistIds = new Set((await read('artist_profile_public', 'id:id::text')).map((artist) => String(artist.id)))
    } catch (error) {
      if (!missingPublicView(error)) throw error
    }
  }
  return addSongCredits(client, songs.filter((song) => isPublicSong(song, publicArtistIds)))
}
