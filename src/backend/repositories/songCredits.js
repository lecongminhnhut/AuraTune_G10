const missingSchema = new Set(['PGRST202', '42883', 'PGRST205', '42P01']);
const numericId = (value) => /^-?\d{1,19}$/.test(String(value ?? ''));
const legacyCreditsRpc = 'catalog_song_artist_credits';

export async function readPublicArtistIds(client, artistIds) {
  const ids = [...new Set(artistIds.filter(numericId).map(String))];
  const visible = new Set();
  for (let index = 0; index < ids.length; index += 200) {
    const { data, error } = await client.from('artist_profile_public').select('id:id::text').in('id', ids.slice(index, index + 200));
    if (error && !missingSchema.has(error.code)) throw error;
    for (const row of data ?? []) visible.add(String(row.id));
  }
  return visible;
}

export function creditedArtistIds(song) {
  const featured = song.featured_artist_id == null ? null : String(song.featured_artist_id);
  const ids = new Set();
  let hasMain = false;
  for (const credit of song.artist_credits ?? []) {
    if (credit.id == null) continue;
    const id = String(credit.id);
    ids.add(id);
    if (!credit.is_featured && id !== featured) hasMain = true;
  }
  if (!hasMain && song.artist_id != null) ids.add(String(song.artist_id));
  if (featured != null) ids.add(featured);
  return ids;
}

export async function readSongCredits(client, songIds) {
  const creditsBySong = new Map();
  const ids = [...new Set(songIds.filter(numericId).map(String))];
  if (typeof client?.rpc === 'function') {
    let rpc = 'catalog_song_artist_credit_roles';
    for (let index = 0; index < ids.length; index += 200) {
      const params = { p_song_ids: ids.slice(index, index + 200) };
      let result = await client.rpc(rpc, params);
      if (rpc !== legacyCreditsRpc && missingSchema.has(result.error?.code)) {
        rpc = legacyCreditsRpc;
        result = await client.rpc(rpc, params);
      }
      const { data, error } = result;
      if (error && missingSchema.has(error.code)) break;
      if (error) throw error;
      for (const row of data ?? []) {
        if (!row.name?.trim()) continue;
        const songId = String(row.song_id);
        if (!creditsBySong.has(songId)) creditsBySong.set(songId, []);
        creditsBySong.get(songId).push({
          id: String(row.artist_id), name: row.name, is_public: row.is_public === true,
          ...(row.is_featured === true ? { is_featured: true } : {}),
        });
      }
    }
  }
  return creditsBySong;
}

export async function addSongCredits(client, songs) {
  const creditsBySong = await readSongCredits(client, songs.filter(song => song.is_active !== false).map(song => song.song_id));
  const fallback = songs.filter((song) => song.is_active !== false && song.artist && !creditsBySong.has(String(song.song_id)));
  const visible = client ? await readPublicArtistIds(client, fallback.map((song) => song.artist_id)) : new Set();
  return songs.map((song) => {
    const explicitCredits = creditsBySong.get(String(song.song_id));
    const artist_credits = explicitCredits ?? (song.is_active !== false && song.artist
      ? [{ id: song.artist_id, name: song.artist, is_public: visible.has(String(song.artist_id)) }]
      : []);
    const mainCredits = explicitCredits?.filter((credit) => !credit.is_featured) ?? [];
    const primary = mainCredits.length === 1 ? mainCredits[0]
      : mainCredits.find((credit) => credit.id === String(song.artist_id));
    // Keep non-enumerable managed-source properties available to the stream handler.
    if (primary) Object.assign(song, { artist: primary.name, artist_id: primary.id });
    return Object.assign(song, { artist_credits });
  });
}
