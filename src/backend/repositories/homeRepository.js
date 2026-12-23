import { supabase as defaultClient } from '../../database/supabaseClient.js';
import { listAllCatalogSongs, listSongsByAlbumIds } from './songRepository.js';
import { countArtistListeners, countPlays } from '../services/homeChartService.js';

// Group 020 (Home and Charts): reads for the Home sections and the Charts page.
// Public play events are separate from user-managed listening history, so deleting personal
// history cannot change public charts. Only totals per track leave the server.

const PAGE_SIZE = 1000;
// The view of migration 004 (Group 091) is missing on a project that has not applied it.
const MISSING_VIEW_CODES = new Set(['PGRST205', '42P01']);
// A counting function is missing until its migration is applied and PostgREST reloads its schema.
const MISSING_FUNCTION_CODES = new Set(['PGRST202', '42883']);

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

  // Reads public_play_events to the end; there is no row limit, because a total counted from part
  // of the plays would be wrong. Ordered by time, so plays recorded meanwhile land on the last
  // page and cannot shift the earlier ones.
  async function listPlayRows(since = null, columns = 'song_id') {
    const db = requireClient();
    const rows = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      let query = db.from('public_play_events').select(columns)
        .order('played_at', { ascending: true }).order('event_id', { ascending: true });
      if (since) query = query.gte('played_at', since.toISOString());
      const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw new HomeDataError(error);
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE_SIZE) return rows;
    }
  }

  // All rows of a counting function, or null when the function does not exist yet.
  const warned = new Set();
  async function callCounter(name, args, key) {
    const db = requireClient();
    const rows = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await db.rpc(name, args).order(key, { ascending: true }).range(from, from + PAGE_SIZE - 1);
      if (error) {
        if (!MISSING_FUNCTION_CODES.has(error.code)) throw new HomeDataError(error);
        if (!warned.has(name)) console.warn(`${name} is missing until its migration is applied; reading every play row instead.`);
        warned.add(name);
        return null;
      }
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE_SIZE) return rows;
    }
  }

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

    // Every public play since `since` (all plays when null) as { song_id }.
    listPlayRows,

    // Plays per song since `since` (all plays when null), as a Map of song id -> count, counted by
    // the database (chart_song_play_counts, migration 027). Without that function every play row
    // is read and counted here: slower, but still every play.
    async listPlayCounts(since = null) {
      const rows = await callCounter('chart_song_play_counts', { p_since: since ? since.toISOString() : null }, 'song_id');
      if (rows) return new Map(rows.map((row) => [String(row.song_id), Number(row.play_count) || 0]));
      return countPlays(await listPlayRows(since));
    },

    // Unique listeners per artist since `since`, as a Map of artist id -> count. `artistBySong`
    // (song id -> artist id) names the songs that count for each artist. Counted by the database
    // (chart_artist_listener_counts, migration 028), or from every play row without it. Null when
    // the database does not record listeners yet.
    async listArtistListenerCounts(since, artistBySong) {
      const pairs = [...artistBySong].filter(([songId]) => /^\d{1,18}$/.test(songId));
      if (!pairs.length) return new Map();
      const rows = await callCounter('chart_artist_listener_counts', {
        p_song_ids: pairs.map(([songId]) => songId),
        p_artist_ids: pairs.map(([, artistId]) => artistId),
        p_since: since ? since.toISOString() : null,
      }, 'artist_id');
      if (rows) return new Map(rows.map((row) => [String(row.artist_id), Number(row.listener_count) || 0]));
      try {
        return countArtistListeners(await listPlayRows(since, 'song_id,listener_id'), artistBySong);
      } catch (error) {
        // Before migration 025 plays have no listener: the plays are known, their listeners are not.
        if (error.cause?.code === '42703') return null;
        throw error;
      }
    },

    // The newest `limit` albums: release date first (albums without one last), then the higher
    // album_id. Sorted and limited in the query, because one request returns at most 1,000 rows
    // and sorting after the read would miss the newest albums of a larger table.
    async listAlbums({ limit = 5 } = {}) {
      const { data, error, count } = await requireClient()
        .from('albums')
        .select('album_id,title,artist_id,release_date,image_url,artists(artist_id,name),songs!inner()', { count: 'exact' })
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
