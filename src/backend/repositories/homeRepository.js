import { supabase as defaultClient } from '../../database/supabaseClient.js';
import { listAllCatalogSongs, listSongsByAlbumIds } from './songRepository.js';

// Group 020 (Home and Charts): reads for the Home sections and the Charts page.
// Public play events are separate from user-managed listening history, so deleting personal
// history cannot change public charts. Only totals per track leave the server.

const PAGE_SIZE = 1000;
const MAX_PLAY_ROWS = 50000;
// The view of migration 004 (Group 091) is missing on a project that has not applied it.
const MISSING_VIEW_CODES = new Set(['PGRST205', '42P01']);

export class HomeDataError extends Error {
  constructor(cause) {
    super('Không tải được dữ liệu trang chủ.');
    this.name = 'HomeDataError';
    this.cause = cause;
  }
}

export function createHomeRepository({ client = defaultClient } = {}) {
  const requireClient = () => {
    if (!client) throw new HomeDataError(new Error('Supabase is not configured'));
    return client;
  };
  const wrap = async (read) => {
    try {
      return await read();
    } catch (error) {
      throw error instanceof HomeDataError ? error : new HomeDataError(error);
    }
  };

  return {
    // Every active catalog track with album and artist (same shape as GET /songs). Charts rank
    // the whole catalog, so a track with few lifetime plays can still lead a period.
    listSongs() {
      return wrap(() => listAllCatalogSongs({ client: requireClient() }));
    },

    // Active tracks of the given albums, whatever their place in the catalog.
    listSongsByAlbum(albumIds) {
      return wrap(() => listSongsByAlbumIds(albumIds, { client: requireClient() }));
    },

    // Public play and listener ids since `since`; private history deletion cannot remove them.
    async listPlayRows(since = null) {
      const db = requireClient();
      const rows = [];
      for (let from = 0; from < MAX_PLAY_ROWS; from += PAGE_SIZE) {
        let query = db.from('public_play_events').select('song_id,listener_id').order('event_id', { ascending: true });
        if (since) query = query.gte('played_at', since.toISOString());
        const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
        if (error) throw new HomeDataError(error);
        rows.push(...(data ?? []));
        if (!data || data.length < PAGE_SIZE) break;
      }
      return rows;
    },

    // The newest `limit` albums: release date first (albums without one last), then the higher
    // album_id. Sorted and limited in the query, because one request returns at most 1,000 rows
    // and sorting after the read would miss the newest albums of a larger table.
    async listAlbums({ limit = 5 } = {}) {
      const { data, error, count } = await requireClient()
        .from('albums')
        .select('album_id,title,artist_id,release_date,image_url,artists(artist_id,name)', { count: 'exact' })
        .order('release_date', { ascending: false, nullsFirst: false })
        .order('album_id', { ascending: false })
        .range(0, limit - 1);
      if (error) throw new HomeDataError(error);
      const albums = data ?? [];
      return { albums, total: count ?? albums.length };
    },

    // Public artist profiles only (view artist_profile_public, Group 091): hidden profiles and
    // artists whose account is banned are not in the view. Without the view there is nothing
    // public to show, so the list is empty, as in the public catalog (catalogRepository).
    async listPublicArtists() {
      const db = requireClient();
      const rows = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await db
          .from('artist_profile_public')
          .select('id:id::text,name,image_url')
          .order('id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1);
        if (error) {
          if (MISSING_VIEW_CODES.has(error.code)) return [];
          throw new HomeDataError(error);
        }
        rows.push(...(data ?? []));
        if (!data || data.length < PAGE_SIZE) return rows;
      }
    },
  };
}

export const homeRepository = createHomeRepository();
