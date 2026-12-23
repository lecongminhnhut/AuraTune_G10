import { normalizeSong } from './songRepository.js';
import { isAvailableSong } from '../services/homeChartService.js';

const ID_PATTERN = /^(?:0|-?[1-9]\d{0,18})$/;
const MIN_ID = -9223372036854775808n;
const MAX_ID = 9223372036854775807n;

export function isArtistId(value) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) return false;
  const id = BigInt(value);
  return id >= MIN_ID && id <= MAX_ID;
}

function imageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

async function readFeaturedSongs(client, id, managedMediaReady) {
  const songs = [];
  const pageSize = 100;
  for (let offset = 0; songs.length < 5; offset += pageSize) {
    const { data, error } = await client.rpc('artist_profile_song_candidates', { p_artist_id: id, p_offset: offset, p_limit: pageSize });
    if (error?.code === 'PGRST202' || error?.code === '42883') return null;
    if (error || !Array.isArray(data)) throw new Error('Artist content unavailable');
    for (const row of data) {
      const song = normalizeSong({ ...row, manager_public: true });
      if (isAvailableSong(song, managedMediaReady)) songs.push({ id: song.song_id, title: song.title });
      if (songs.length === 5) break;
    }
    if (data.length < pageSize) break;
  }
  return songs;
}

export function createArtistRepository({ getClient = async () => (await import('../../database/supabaseClient.js')).supabase, managedMediaReady = false } = {}) {
  return {
    async readContent(id,section) {
      if(!isArtistId(id) || !['songs','albums','playlists'].includes(section))throw new TypeError('Invalid request');
      const client=await getClient();if(!client)throw new Error('Artist storage unavailable');
      const featured = section === 'songs' ? await readFeaturedSongs(client, id, managedMediaReady) : null;
      const {data,error} = featured ? { data: featured } : await client.rpc('artist_profile_content',{p_artist_id:id,p_section:section});
      if(error){const failure=new Error('Artist content unavailable');if(error.code==='P0404')failure.notFound=true;throw failure;}
      if(!Array.isArray(data) || section==='songs' && data.length>5 || section==='playlists' && data.length>6)throw new Error('Invalid content');
      const seen=new Set();return data.map(item=>{
        if(typeof item?.id!=='string' || (section==='playlists'?!/^[A-Za-z0-9_-]{1,128}$/.test(item.id):!isArtistId(item.id)) || seen.has(item.id) || typeof item.title!=='string' || !item.title.trim())throw new Error('Invalid content');
        seen.add(item.id);return {id:item.id,title:item.title};
      });
    },
    async findPublicArtistById(id) {
      if (!isArtistId(id)) throw new TypeError('Invalid Artist ID');
      const client = await getClient();
      if (!client) throw new Error('Artist storage unavailable');
      // A single SQL view applies parent/account policy and casts int8 to text
      // before PostgREST JSON. No raw rows, second account query or demo fallback.
      let { data, error } = await client.from('artist_profile_public')
        .select('id,name,image_url,biography,follower_count').eq('id', id).maybeSingle();
      // Allow a rolling deployment while migration 025 is being applied.
      if (error?.code === 'PGRST204' || error?.code === '42703') {
        ({ data, error } = await client.from('artist_profile_public')
          .select('id,name,image_url,biography').eq('id', id).maybeSingle());
      }
      if (error) throw new Error('Artist storage unavailable');
      if (!data) return null;
      if (typeof data.id !== 'string' || data.id !== id || typeof data.name !== 'string' || !data.name.trim()) {
        throw new Error('Invalid Artist identity source');
      }
      return {
        id: data.id,
        name: data.name.trim(),
        imageUrl: imageUrl(data.image_url),
        biography: typeof data.biography === 'string' && data.biography.trim() ? data.biography : null,
        ...(typeof data.follower_count === 'string' && /^\d+$/.test(data.follower_count)
          ? { followerCount: data.follower_count } : {}),
      };
    },
  };
}
