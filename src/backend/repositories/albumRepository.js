import { supabase as defaultSupabase } from '../../database/supabaseClient.js'
import { CATALOG_ALBUMS, CATALOG_SONGS } from './catalogRepository.js'
import { isPublicSong } from './catalogRepository.js'

const relation = (value) => Array.isArray(value) ? value[0] ?? null : value ?? null
const asNumberOrNull = (value) => value == null || !Number.isFinite(Number(value)) ? null : Number(value)

const mapAlbum = (row) => {
  const artist = relation(row.artists)
  const tracks = Array.isArray(row.songs) ? row.songs : []
  return {
    id: String(row.album_id ?? row.id),
    title: row.title ?? '',
    releaseYear: row.release_date ? Number(String(row.release_date).slice(0, 4)) : null,
    coverArt: row.image_url ?? row.cover ?? null,
    artist: {
      id: String(row.artist_id ?? artist?.artist_id ?? artist?.id ?? ''),
      name: artist?.name ?? row.subtitle ?? '',
    },
    tracks: tracks.map((track) => ({
      id: String(track.song_id ?? track.id),
      title: track.title ?? '',
      duration: asNumberOrNull(track.duration ?? track.duration_seconds),
      playCount: asNumberOrNull(track.total_plays ?? track.play_count) ?? 0,
      trackNumber: asNumberOrNull(track.track_number),
    })),
  }
}

export function createAlbumRepository(client = defaultSupabase) {
  return {
    async findAlbumDetails(id) {
      if (client) {
        const { data, error } = await client
          .from('albums')
          .select('album_id:album_id::text,title,artist_id:artist_id::text,release_date,image_url,artists:artists(artist_id,name),songs:songs(*,song_id:song_id::text,management_artist_id:management_artist_id::text)')
          .eq('album_id', id)
          .maybeSingle()
        if (error && error.code !== '22P02') throw error
        if (data) {
          const songs=data.songs||[]
          let visible=new Set()
          const managers=[...new Set(songs.filter(s=>s.management_artist_id!=null).map(s=>String(s.management_artist_id)))]
          if(managers.length) {
            const result=await client.from('artist_profile_public').select('id:id::text').in('id',managers)
            if(result.error)throw result.error
            visible=new Set((result.data||[]).map(a=>String(a.id)))
          }
          return mapAlbum({...data,songs:songs.filter(song=>isPublicSong(song,visible))})
        }
      }

      const album = CATALOG_ALBUMS.find((item) => String(item.id) === String(id) && item.is_active !== false && !item.deleted_at)
      if (!album) return null
      const songs = CATALOG_SONGS
        .filter((song) => String(song.album_id) === String(id) && song.is_active !== false && !song.deleted_at)
        .map((song) => ({
          song_id: song.song_id ?? song.id,
          title: song.title,
          duration: song.duration,
          total_plays: song.total_plays,
        }))
      return mapAlbum({ ...album, album_id: album.id, songs, artists: { artist_id: album.artist_id, name: album.subtitle } })
    },
  }
}

export const albumRepository = createAlbumRepository()
