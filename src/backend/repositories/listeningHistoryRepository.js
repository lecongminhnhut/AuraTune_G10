import { supabase as defaultClient } from '../../database/supabaseClient.js';

// Group 040 (041-FR-014): play events stored in Supabase `listening_history`
// (history_id, user_id, song_id, played_at, duration_listened — team ER design).
// Rows are returned with the API names `id` and `listened_duration`.
// No in-memory fallback: when the database is not configured the API answers 503.

const COLUMNS = 'id:history_id, user_id, song_id, listened_duration:duration_listened, played_at';

export function orderPlaybackRows(query, cursor) {
  const ordered = query.order('played_at', { ascending: false }).order('history_id', { ascending: false });
  if (!cursor) return ordered;
  return ordered.or(`played_at.lt.${cursor.playedAt},and(played_at.eq.${cursor.playedAt},history_id.lt.${cursor.id})`);
}

export class HistoryStorageUnavailableError extends Error {
  constructor() {
    super('Listening history storage is not configured.');
    this.name = 'HistoryStorageUnavailableError';
  }
}

export function createListeningHistoryRepository(client = defaultClient) {
  const table = () => {
    if (!client) throw new HistoryStorageUnavailableError();
    return client.from('listening_history');
  };

  return {
    async insert({ userId, songId, listenedSeconds, eventId, playedAt = new Date() }) {
      const payload = { user_id: userId, song_id: songId, duration_listened: listenedSeconds, played_at: playedAt.toISOString() };
      if (eventId) payload.event_id = eventId;
      if (!eventId) {
        const { data, error } = await table().insert(payload).select(COLUMNS).single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await client.rpc('record_listening_history_event', {
        p_user_id: userId, p_song_id: songId, p_duration_listened: listenedSeconds,
        p_played_at: playedAt.toISOString(), p_event_id: eventId,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return row ? {
        id: row.history_id, user_id: row.user_id, song_id: row.song_id,
        listened_duration: row.duration_listened, played_at: row.played_at,
      } : null;
    },

    // Listened time only grows within a session; the row must belong to the user.
    async raiseListened({ userId, id, listenedSeconds }) {
      const { data, error } = await table()
        .update({ duration_listened: listenedSeconds })
        .eq('history_id', id)
        .eq('user_id', userId)
        .or(`duration_listened.is.null,duration_listened.lt.${listenedSeconds}`)
        .select(COLUMNS)
        .maybeSingle();
      if (error) throw error;
      if (data) return data;
      const existing = await table().select(COLUMNS).eq('history_id', id).eq('user_id', userId).maybeSingle();
      if (existing.error) throw existing.error;
      return existing.data;
    },

    async listRecent(userId, limit, cursor = null) {
      const query = table()
        .select(COLUMNS)
        .eq('user_id', userId)
        .gte('played_at', new Date(Date.now() - 365 * 24 * 3600 * 1000).toISOString());
      const { data, error } = await orderPlaybackRows(query, cursor).limit(limit);
      if (error) throw error;
      return data ?? [];
    },

    async clear(userId) {
      const { error, count } = await table().delete({ count: 'exact' }).eq('user_id', userId);
      if (error) throw error;
      return count ?? 0;
    },

    async remove({ userId, id }) {
      const { data, error } = await table().delete().eq('history_id', id).eq('user_id', userId).select('history_id').maybeSingle();
      if (error) throw error;
      return data;
    },
  };
}

export const listeningHistoryRepository = createListeningHistoryRepository();
