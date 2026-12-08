import { isPublicSong } from './catalogRepository.js'

const missingPublicView = (error) => error?.code === 'PGRST205' || error?.code === '42P01'

export async function readPublicSongRows(client, select) {
  if (!client) throw new Error('Catalog service is unavailable.')
  const read = async (table, columns) => {
    const result = await client.from(table).select(columns)
    if (result.error) throw result.error
    return result.data ?? []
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
      publicArtistIds = new Set((await read('artist_profile_public', 'id')).map((artist) => String(artist.id)))
    } catch (error) {
      if (!missingPublicView(error)) throw error
    }
  }
  return songs.filter((song) => isPublicSong(song, publicArtistIds))
}
