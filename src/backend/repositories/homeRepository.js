import { supabase as defaultClient } from '../../database/supabaseClient.js';
import { listCatalogSongs } from './songRepository.js';

// Group 020 (Home and Charts): reads for the Home sections and the Charts page.
// listening_history is readable only by the backend (service role, migration 007), so play
// counts are aggregated here and only totals per track leave the server.

const PAGE_SIZE = 1000;
const MAX_PLAY_ROWS = 50000;

export class HomeDataError extends Error {
  constructor(cause) {
    super('Không tải được dữ liệu trang chủ.');
    this.name = 'HomeDataError';
    this.cause = cause;
  }
}

export function createHomeRepository({ client = defaultClient, listSongs = listCatalogSongs } = {}) {
  const requireClient = () => {
    if (!client) throw new HomeDataError(new Error('Supabase is not configured'));
    return client;
  };

  return {
    // Active catalog tracks with album and artist (same shape as GET /songs).
    async listSongs() {
      try {
        return await listSongs({ limit: 200 });
      } catch (error) {
        throw new HomeDataError(error);
      }
    },

    // song_id of every play since `since` (all plays when `since` is null).
    async listPlayRows(since = null) {
      const db = requireClient();
      const rows = [];
      for (let from = 0; from < MAX_PLAY_ROWS; from += PAGE_SIZE) {
        let query = db.from('listening_history').select('song_id').order('history_id', { ascending: true });
        if (since) query = query.gte('played_at', since.toISOString());
        const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
        if (error) throw new HomeDataError(error);
        rows.push(...(data ?? []));
        if (!data || data.length < PAGE_SIZE) break;
      }
      return rows;
    },

    async listAlbums() {
      const { data, error } = await requireClient()
        .from('albums')
        .select('album_id,title,artist_id,release_date,image_url,artists(artist_id,name)');
      if (error) throw new HomeDataError(error);
      return data ?? [];
    },

    async listArtists() {
      const { data, error } = await requireClient().from('artists').select('artist_id,name,image_url');
      if (error) throw new HomeDataError(error);
      return data ?? [];
    },
  };
}

export const homeRepository = createHomeRepository();
