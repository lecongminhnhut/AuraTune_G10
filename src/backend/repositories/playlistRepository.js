import { supabase } from '../../database/supabaseClient.js';
import { findSongsByIds } from './songRepository.js';

// Group 060 on the shared Supabase schema (team ER design + migration 008):
//   playlists(playlist_id bigint, user_id_creator, name, status, description, cover_url, cover_key,
//             is_official, is_collaborative, created_at, updated_at)
//   playlist_songs(playlist_id, song_id bigint, sort_order, added_by_user_id, added_at)
//   playlist_shared_users(playlist_id, shared_with_user_id, shared_at), playlist_bookmarks(user_id, playlist_id)
// Rows are mapped to the service shape: `id` = playlist_id as a string, `title` = name.

const PLAYLIST_ID = /^\d{1,18}$/;
const CATALOG_SONG_ID = /^\d{1,18}$/;
const PLAYLIST_SELECT = '*, id:playlist_id::text';

export const isPlaylistId = (value) => PLAYLIST_ID.test(String(value ?? ''));
export const isCatalogSongId = (value) => CATALOG_SONG_ID.test(String(value ?? ''));

const missingDb = () => Object.assign(new Error('Playlist storage is not configured.'), { code: 'STORAGE_UNAVAILABLE' });

// Tables that reference playlists.playlist_id. The team ER schema declares these foreign keys
// without ON DELETE, so their rows are removed before the playlist itself.
export const PLAYLIST_CHILD_TABLES = ['playlist_bookmarks', 'playlist_shared_users', 'playlist_songs'];

export const fromPlaylistRow = (row) => (row ? { ...row, id: String(row.id ?? row.playlist_id), title: row.name ?? '' } : row);

// PostgREST reports an unknown column as PGRST204 (insert payload) or Postgres 42703.
export const isMissingColumn = (error, column) => ['PGRST204', '42703'].includes(error?.code) && String(error?.message ?? '').includes(column);

// A function is missing until its migration is applied and PostgREST reloads its schema.
const isMissingFunction = (error) => ['PGRST202', '42883'].includes(error?.code);

const newPlaylistRow = (userId, payload) => ({
  user_id_creator: userId, name: payload.title.trim(), description: payload.description?.trim() || '', cover_url: payload.coverUrl || null,
  cover_key: payload.cover || 'aurora', status: 'Private', is_official: false, is_collaborative: false,
});

const toColumns = (patch) => {
  const { title, ...rest } = patch;
  return title === undefined ? rest : { ...rest, name: title };
};

export function createPlaylistRepository(client = supabase) {
  const requireDb = () => { if (!client) throw missingDb(); return client; };
  const scopedRpc = async (method, principal, args) => {
    const { data, error } = await requireDb().rpc('playlist_workflow_' + method, {
      p_actor: principal.id, p_session: principal.session_id, p_device: principal.device, ...args,
    });
    if (error) throw error;
    return data;
  };
  return {
    workflowCreate: (principal, key, title, description) =>
      scopedRpc('create', principal, { p_key: key, p_title: title, p_description: description }),
    workflowReceipt: (principal, key) => scopedRpc('receipt', principal, { p_key: key }),
    workflowAccess: (principal, id, action, expected = null, args = {}) =>
      scopedRpc('access', principal, { p_playlist: id, p_action: action, p_expected: expected, p_args: args }),
    async listOwned(userId) {
      const { data, error } = await requireDb().from('playlists').select(PLAYLIST_SELECT).eq('user_id_creator', userId).eq('is_official', false).order('updated_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(fromPlaylistRow);
    },
    async listPublic() {
      const { data, error } = await requireDb().from('playlists').select(PLAYLIST_SELECT).eq('status', 'Public').order('updated_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(fromPlaylistRow);
    },
    async listLibrary(userId) {
      const db = requireDb();
      const [owned, shared, saved] = await Promise.all([
        db.from('playlists').select(PLAYLIST_SELECT).eq('user_id_creator', userId).eq('is_official', false),
        db.from('playlist_shared_users').select(`playlists(${PLAYLIST_SELECT})`).eq('shared_with_user_id', userId),
        db.from('playlist_bookmarks').select(`playlists(${PLAYLIST_SELECT})`).eq('user_id', userId),
      ]);
      for (const result of [owned, shared, saved]) if (result.error) throw result.error;
      const rows = [
        ...(owned.data || []),
        ...(shared.data || []).map((row) => row.playlists).filter(Boolean),
        ...(saved.data || []).map((row) => (row.playlists?.status === 'Public' ? { ...row.playlists, isBookmarked: true } : null)).filter(Boolean),
      ].map(fromPlaylistRow);
      const byId = new Map();
      for (const row of rows) byId.set(row.id, { ...byId.get(row.id), ...row, isBookmarked: Boolean(byId.get(row.id)?.isBookmarked || row.isBookmarked) });
      return [...byId.values()].sort((a, b) => String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')));
    },
    async findById(id) {
      if (!isPlaylistId(id)) return null;
      const { data, error } = await requireDb().from('playlists').select(PLAYLIST_SELECT).eq('playlist_id', id).maybeSingle();
      if (error) throw error;
      return fromPlaylistRow(data);
    },
    // Members in playlist order, with catalog metadata (title, artist, album) and the contributor.
    async getSongs(id) {
      const db = requireDb();
      const { data: links, error } = await db.from('playlist_songs').select('song_id:song_id::text, sort_order, added_by_user_id, added_at').eq('playlist_id', id).order('sort_order').order('added_at');
      if (error) throw error;
      if (!links?.length) return [];
      const catalog = await findSongsByIds(links.map((link) => String(link.song_id)),{client:db});
      const contributorIds = [...new Set(links.map((link) => link.added_by_user_id).filter(Boolean))];
      let contributors = new Map();
      if (contributorIds.length) {
        const result = await db.from('users').select('user_id, display_name, avatar_url').in('user_id', contributorIds);
        if (result.error) throw result.error;
        contributors = new Map((result.data || []).map((user) => [user.user_id, { id: user.user_id, display_name: user.display_name, avatar_url: user.avatar_url }]));
      }
      return links
        .map((link) => {
          const song = catalog.get(String(link.song_id));
          if (!song || song.is_active === false) return null;
          const { audio_url: _audioUrl, source: _source, ...metadata } = song;
          return { ...metadata, song_id: String(link.song_id), sort_order: link.sort_order, added_at: link.added_at, added_by_user_id: link.added_by_user_id, added_by: contributors.get(link.added_by_user_id) || null };
        })
        .filter(Boolean);
    },
    // Every member id in playlist order, including songs hidden from listeners (inactive in the
    // catalog). Reordering must keep those rows, since reorder_playlist_songs needs the full set.
    async getMemberIds(id) {
      const { data, error } = await requireDb().from('playlist_songs').select('song_id:song_id::text').eq('playlist_id', id).order('sort_order').order('added_at');
      if (error) throw error;
      return (data || []).map((row) => String(row.song_id));
    },
    // The playlist a finished save stored under this key, or null. The key is only ever stored
    // together with the complete playlist (see createWithSongs).
    async findByRequestKey(userId, requestKey) {
      const { data, error } = await requireDb().from('playlists').select(PLAYLIST_SELECT).eq('user_id_creator', userId).eq('client_request_key', requestKey).maybeSingle();
      if (error && isMissingColumn(error, 'client_request_key')) return null; // before migration 021
      if (error) throw error;
      return fromPlaylistRow(data);
    },
    // Stores a playlist, its songs and its request key in one transaction (migration 030). When the
    // key belongs to a finished save, that playlist is returned with `deduplicated` and nothing is
    // written. `songIds` must already be validated.
    async createWithSongs(userId, payload, songIds = []) {
      const row = newPlaylistRow(userId, payload);
      const { data, error } = await requireDb().rpc('create_playlist_with_songs', {
        p_user_id: userId, p_request_key: payload.requestKey ?? null, p_name: row.name, p_description: row.description,
        p_cover_url: row.cover_url, p_cover_key: row.cover_key, p_song_ids: songIds.map(String),
      });
      if (error && isMissingFunction(error)) return this.createInSteps(userId, payload, songIds);
      if (error) throw error;
      const saved = await this.findById(data?.id);
      if (!saved) throw new Error('The saved playlist could not be read back.');
      return data.created ? saved : { ...saved, deduplicated: true };
    },
    // Used until migration 030 is applied. The request key is written last, so here too a stored key
    // means the songs were saved. A save that fails half way removes its own playlist, which no
    // client has seen yet.
    async createInSteps(userId, payload, songIds) {
      const db = requireDb();
      const finished = payload.requestKey ? await this.findByRequestKey(userId, payload.requestKey) : null;
      if (finished) return { ...finished, deduplicated: true };
      const { data, error } = await db.from('playlists').insert(newPlaylistRow(userId, payload)).select(PLAYLIST_SELECT).single();
      if (error) throw error;
      const saved = fromPlaylistRow(data);
      try {
        await this.appendSongs(saved.id, userId, songIds);
        if (!payload.requestKey) return saved;
        const keyed = await db.from('playlists').update({ client_request_key: payload.requestKey }).eq('playlist_id', saved.id);
        if (keyed.error && !isMissingColumn(keyed.error, 'client_request_key')) throw keyed.error;
        return saved;
      } catch (failure) {
        await this.delete(saved.id).catch((cleanup) => console.error('Unfinished playlist was not removed:', cleanup.message));
        // Another request with the same key finished first: its playlist is the result.
        const winner = failure.code === '23505' && payload.requestKey ? await this.findByRequestKey(userId, payload.requestKey) : null;
        if (winner) return { ...winner, deduplicated: true };
        throw failure;
      }
    },
    async update(id, patch) {
      const { data, error } = await requireDb().from('playlists').update({ ...toColumns(patch), updated_at: new Date().toISOString() }).eq('playlist_id', id).select(PLAYLIST_SELECT).single();
      if (error) throw error;
      return fromPlaylistRow(data);
    },
    async touch(id) {
      const { error } = await requireDb().from('playlists').update({ updated_at: new Date().toISOString() }).eq('playlist_id', id);
      if (error) throw error;
    },
    // Without ON DELETE CASCADE the playlist row cannot go while songs, members or bookmarks
    // still point at it (Postgres 23503), so those rows are removed first.
    async delete(id) {
      const db = requireDb();
      for (const table of PLAYLIST_CHILD_TABLES) {
        const { error } = await db.from(table).delete().eq('playlist_id', id);
        if (error) throw error;
      }
      const { error } = await db.from('playlists').delete().eq('playlist_id', id);
      if (error) throw error;
    },
    async isCollaborator(id, userId) {
      if (!isPlaylistId(id) || !userId) return false;
      const { data, error } = await requireDb().from('playlist_shared_users').select('playlist_id').eq('playlist_id', id).eq('shared_with_user_id', userId).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async setCollaboration(id, enabled) {
      const { error } = await requireDb().rpc('set_playlist_collaboration', {
        p_playlist_id: String(id),
        p_enabled: Boolean(enabled),
      });
      if (error) throw error;
    },
    // Appends catalog songs that are not in the playlist yet. Ids outside the database catalog
    // (for example the demo ids `t1`…`t10`) are reported as `invalid` instead of being stored.
    // Songs already in the playlist are skipped by the RPC and reported as `duplicateIds`.
    // Splits requested ids into active catalog songs and the rest, without writing anything.
    async validateSongs(songIds) {
      const requested = [...new Set(songIds.map(String))];
      const catalog = await findSongsByIds(requested.filter(isCatalogSongId));
      const valid = requested.filter((songId) => isCatalogSongId(songId) && catalog.get(songId)?.source === 'database' && catalog.get(songId).is_active !== false);
      return { valid, invalid: requested.length - valid.length };
    },
    // Appends songs that are not in the playlist yet (append_playlist_songs skips existing ones),
    // so repeating the call after a lost response changes nothing.
    async appendSongs(id, userId, validIds) {
      if (!validIds.length) return { added: 0, songIds: [], duplicateIds: [] };
      const { data, error } = await requireDb().rpc('append_playlist_songs', {
        p_playlist_id: String(id),
        p_song_ids: validIds.map(String),
        p_user_id: userId,
      });
      // A concurrent insert of the same song loses on the (playlist_id, song_id) key.
      if (error?.code === '23505') return { added: 0, songIds: [], duplicateIds: validIds };
      if (error) throw error;
      const addedIds = (data || []).map(String);
      const added = new Set(addedIds);
      return { added: addedIds.length, songIds: addedIds, duplicateIds: validIds.filter((songId) => !added.has(songId)) };
    },
    async addSongs(id, userId, songIds) {
      const { valid, invalid } = await this.validateSongs(songIds);
      return { ...(await this.appendSongs(id, userId, valid)), invalid };
    },
    async removeSong(id, songId) {
      if (!isCatalogSongId(songId)) return;
      const { error } = await requireDb().rpc('remove_playlist_song', {
        p_playlist_id: String(id),
        p_song_id: String(songId),
      });
      if (error) throw error;
    },
    async reorder(id, ids) {
      if (!ids.every(isCatalogSongId)) throw Object.assign(new Error('Invalid playlist order'), { code: '22023' });
      const { error } = await requireDb().rpc('reorder_playlist_songs', { p_playlist_id: String(id), p_song_ids: ids.map(String) });
      if (error) throw error;
    },
  };
}

export const playlistRepository = createPlaylistRepository();
