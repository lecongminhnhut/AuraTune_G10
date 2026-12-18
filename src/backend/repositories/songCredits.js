const missingSchema = new Set(['PGRST202', '42883', 'PGRST205', '42P01']);
const numericId = (value) => /^-?\d{1,19}$/.test(String(value ?? ''));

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

export async function addSongCredits(client, songs) {
  const creditsBySong = new Map();
  const ids = songs.filter((song) => song.is_active !== false && numericId(song.song_id)).map((song) => song.song_id);
  if (typeof client?.rpc === 'function') {
    for (let index = 0; index < ids.length; index += 200) {
      const { data, error } = await client.rpc('catalog_song_artist_credits', { p_song_ids: ids.slice(index, index + 200) });
      if (error && missingSchema.has(error.code)) break;
      if (error) throw error;
      for (const row of data ?? []) {
        if (!row.name?.trim()) continue;
        if (!creditsBySong.has(row.song_id)) creditsBySong.set(row.song_id, []);
        creditsBySong.get(row.song_id).push({ id: row.artist_id, name: row.name, is_public: row.is_public === true });
      }
    }
  }
  const fallback = songs.filter((song) => song.is_active !== false && song.artist && !creditsBySong.has(song.song_id));
  const visible = client ? await readPublicArtistIds(client, fallback.map((song) => song.artist_id)) : new Set();
  return songs.map((song) => {
    const artist_credits = creditsBySong.get(song.song_id) ?? (song.is_active !== false && song.artist
      ? [{ id: song.artist_id, name: song.artist, is_public: visible.has(song.artist_id) }]
      : []);
    // Keep non-enumerable managed-source properties available to the stream handler.
    return Object.assign(song, { artist_credits });
  });
}
