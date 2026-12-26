import { countPlays } from '../services/homeChartService.js';

const PAGE_SIZE = 1000;
const BATCH_SIZE = 150;
const missingFunction = new Set(['PGRST202', '42883']);
const warnedByClient = new WeakMap();

export async function readChartCounter(client, name, args, key) {
  if (typeof client.rpc !== 'function') return null;
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const query = client.rpc(name, args);
    const paged = typeof query.order === 'function';
    const { data, error } = await (paged ? query.order(key, { ascending: true }).range(offset, offset + PAGE_SIZE - 1) : query);
    if (missingFunction.has(error?.code)) {
      const warned = warnedByClient.get(client) ?? new Set();
      if (!warned.has(name)) console.warn(`${name} is missing until its migration is applied; reading play events instead.`);
      warned.add(name);
      warnedByClient.set(client, warned);
      return null;
    }
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!paged || !data || data.length < PAGE_SIZE) return rows;
  }
}

export async function readPublicPlayRows(client, { since = null, columns = 'song_id', songIds = null } = {}) {
  const batches = songIds ? [] : [null];
  for (let index = 0; songIds && index < songIds.length; index += BATCH_SIZE) {
    batches.push(songIds.slice(index, index + BATCH_SIZE));
  }
  const rows = [];
  for (const batch of batches) {
    for (let offset = 0; ; offset += PAGE_SIZE) {
      let query = client.from('public_play_events').select(columns)
        .order('played_at', { ascending: true }).order('event_id', { ascending: true });
      if (batch) query = query.in('song_id', batch);
      if (since) query = query.gte('played_at', since.toISOString());
      const { data, error } = await query.range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE_SIZE) break;
    }
  }
  return rows;
}

export async function readRecordedPlayCounts(client, since = null, songIds = null) {
  if (songIds?.length === 0) return new Map();
  const rows = await readChartCounter(client, 'chart_song_play_counts', { p_since: since?.toISOString() ?? null }, 'song_id');
  if (rows) return new Map(rows.map(row => [String(row.song_id), Number(row.play_count) || 0]));
  const events = await readPublicPlayRows(client, { since, columns: 'song_id:song_id::text,event_id', songIds });
  const unique = new Set();
  return countPlays(events.filter(({ event_id: id }) => {
    if (id == null) return true;
    if (unique.has(id)) return false;
    unique.add(id);
    return true;
  }));
}

function storedCount(value) {
  const count = Number(value);
  return value != null && Number.isSafeInteger(count) && count >= 0 ? count : null;
}

// 029 brings the stored counter up to the event count. Apply the same floor on reads
// during rollout, without doubling events that are already included in total_plays.
export async function readLifetimeSongCounts(client, songs) {
  const ids = [...new Set(songs.map(song => String(song.song_id)))];
  let recorded;
  try {
    recorded = await readRecordedPlayCounts(client, null, ids);
  } catch (error) {
    if (!['PGRST205', '42P01'].includes(error.code)) throw error;
    recorded = null;
  }
  return new Map(songs.map(song => {
    const id = String(song.song_id);
    const stored = storedCount(song.total_plays);
    return [id, recorded ? Math.max(stored ?? 0, recorded.get(id) ?? 0) : stored];
  }));
}

export async function readLifetimeSongCountsById(client, songIds) {
  const ids = [...new Set(songIds)];
  const songs = [];
  for (let index = 0; index < ids.length; index += BATCH_SIZE) {
    const { data, error } = await client.from('songs').select('song_id:song_id::text,total_plays')
      .in('song_id', ids.slice(index, index + BATCH_SIZE));
    if (error) throw error;
    songs.push(...(data ?? []));
  }
  return readLifetimeSongCounts(client, songs);
}
