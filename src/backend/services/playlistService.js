import { supabase } from '../../database/supabaseClient.js';
import { isCatalogSongId, isPlaylistId, playlistRepository as repo } from '../repositories/playlistRepository.js';
import { getPlaylistGeneration } from '../clients/aiServiceClient.js';
import { normalizeAiPlaylistResponse } from './aiPlaylistService.js';
import { homeRepository } from '../repositories/homeRepository.js';
import { countPlays } from './homeChartService.js';
import { MAX_SUGGESTION_LIMIT, parseSuggestionLimit, rankPlaylistSuggestions } from './playlistSuggestionService.js';

const SUGGESTION_POPULARITY_DAYS = 30;

const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
const invalidWorkflowInput = () => fail(400, 'VALIDATION_ERROR', 'Invalid playlist workflow input.');
const workflowKey = key => typeof key === 'string' && /^[A-Za-z0-9:_-]{1,240}$/u.test(key);

async function workflowError(action) {
  try {
    return await action();
  } catch (error) {
    const status = /^WT(401|403|404|409|410|412|422)$/u.exec(error.code || '')?.[1];
    if (status) {
      const messages = {
        401: ['UNAUTHORIZED', 'Authentication required.'],
        403: ['FORBIDDEN', 'The playlist cannot be changed by this listener.'],
        404: ['NOT_FOUND', 'Playlist or receipt unavailable.'],
        409: ['IDEMPOTENCY_CONFLICT', 'This operation key has already been used.'],
        410: ['PLAYLIST_DELETED', 'The original playlist was deleted.'],
        412: ['PLAYLIST_CHANGED', 'The playlist changed. Read the latest version.'],
        422: ['VALIDATION_ERROR', 'One or more playlist inputs are unavailable or invalid.'],
      };
      throw fail(Number(status), ...messages[status]);
    }
    if (error.code === '22023') throw invalidWorkflowInput();
    throw error;
  }
}

export function playlistEtag(revision) {
  return '"playlist-' + revision + '"';
}

export async function createWorkflowPlaylist(principal, key, input) {
  if (!workflowKey(key) || !input || Object.keys(input).some(field => !['title', 'description', 'status'].includes(field)) ||
      typeof input.title !== 'string' || !input.title.trim() || Array.from(input.title.trim()).length > 80 ||
      input.description !== undefined && (typeof input.description !== 'string' || Array.from(input.description.trim()).length > 300) ||
      input.status !== undefined && input.status !== 'Private') throw invalidWorkflowInput();
  return workflowError(() => repo.workflowCreate(principal, key, input.title.trim(), input.description?.trim() || ''));
}

export async function getWorkflowPlaylistReceipt(principal, key) {
  if (!workflowKey(key)) throw invalidWorkflowInput();
  return workflowError(() => repo.workflowReceipt(principal, key));
}

export async function getWorkflowPlaylist(principal, id) {
  const inspect = () => workflowError(() => repo.workflowAccess(principal, id, 'inspect'));
  const before = await inspect();
  const detail = await getPlaylist(id, principal.id);
  const actual = await inspect();
  if (before.revision !== actual.revision) throw fail(412, 'PLAYLIST_CHANGED', 'The playlist changed during readback.');
  return {
    revision: actual.revision,
    detail: {
      ...detail, collaborators: detail.collaborators.map(({ id: memberId, display_name }) => ({ id: memberId, display_name })),
      canEdit: actual.canEdit, isOwner: actual.isOwner, membershipComplete: actual.count === detail.trackIds.length,
    },
  };
}

export async function mutateWorkflowPlaylist(principal, id, action, etag, input = {}) {
  const expected = /^"playlist-(\d+)"$/u.exec(etag || '')?.[1];
  if (!expected) throw fail(428, 'PRECONDITION_REQUIRED', 'A current playlist ETag is required.');
  if (action === 'edit' && (Object.keys(input).length === 0 || Object.entries(input).some(([field, value]) => {
    if (field === 'title') return typeof value !== 'string' || !value.trim() || Array.from(value.trim()).length > 80;
    if (field === 'description') return typeof value !== 'string' || Array.from(value.trim()).length > 300;
    if (field === 'status') return !['Public', 'Private'].includes(value);
    return true;
  }))) throw invalidWorkflowInput();
  if (['add', 'remove', 'reorder'].includes(action)) {
    const ids = input.songIds;
    if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string' || !isCatalogSongId(id)) ||
        new Set(ids).size !== ids.length || ids.length > 100 || action !== 'reorder' && !ids.length ||
        Object.keys(input).some(field => field !== 'songIds' && !(action === 'add' && field === 'placements'))) throw invalidWorkflowInput();
    if (input.placements !== undefined && (!Array.isArray(input.placements) || input.placements.length !== ids.length ||
        input.placements.some((entry, index) => !entry || entry.songId !== ids[index] || !Object.hasOwn(entry, 'beforeSongId') ||
          Object.keys(entry).length !== 2 || entry.beforeSongId !== null && (typeof entry.beforeSongId !== 'string' || !isCatalogSongId(entry.beforeSongId))))) {
      throw invalidWorkflowInput();
    }
  }
  if (action === 'reorder') {
    // Same rule as the REST reorder: members the client cannot see keep their slots. The RPC
    // still checks the ETag revision, so a membership change after this read answers 412.
    // An order that does not fit is passed on unchanged, so the RPC checks access before it fails.
    const order = isPlaylistId(id) ? mergeVisibleOrder(await repo.getMemberIds(id), input.songIds) : null;
    return workflowError(() => repo.workflowAccess(principal, id, action, expected, order ? { ...input, songIds: order } : input));
  }
  return workflowError(() => repo.workflowAccess(principal, id, action, expected, input));
}
const minutes = (song) => Number(song.duration ?? song.duration_seconds ?? 0) || 0;
const normalize = (row, songs = [], owner = null) => ({
  id: String(row.id), title: row.title ?? row.name ?? '', description: row.description || '',
  coverUrl: row.cover_url || null, cover: row.cover_key || 'aurora', status: row.status || 'Private', ownerId: row.user_id_creator, isBookmarked: Boolean(row.isBookmarked),
  owner: owner?.display_name || 'AuraTune listener', isCollaborative: Boolean(row.is_collaborative),
  collaborators: row.collaborators || [], songs, trackIds: songs.map((song) => String(song.song_id)),
  count: songs.length, duration: songs.reduce((sum, song) => sum + minutes(song), 0),
  createdAt: row.created_at, updatedAt: row.updated_at,
});

async function loadOwner(userId) {
  if (!supabase || !userId) return null;
  const { data } = await supabase.from('users').select('id, display_name').eq('id', userId).maybeSingle();
  return data;
}

export async function listLibrary(userId) {
  const playlists = await repo.listLibrary(userId);
  return Promise.all(playlists.map(async (row) => normalize(row, await repo.getSongs(row.id), await loadOwner(row.user_id_creator))));
}

export async function listPublicPlaylists() {
  const rows = await repo.listPublic();
  return Promise.all(rows.map(async (row) => normalize(row, await repo.getSongs(row.id), await loadOwner(row.user_id_creator))));
}

export async function getPlaylist(id, userId = null) {
  const row = await repo.findById(id);
  if (!row || (row.is_official && row.status !== 'Public')) throw fail(404, 'NOT_FOUND', 'Playlist not found.');
  const owner = Boolean(userId) && !row.is_official && row.user_id_creator === userId;
  const collab = Boolean(userId && !owner && !row.is_official && row.is_collaborative && await repo.isCollaborator(id, userId));
  if (row.status !== 'Public' && !owner && !collab) throw fail(404, 'NOT_FOUND', 'Playlist not found.');
  const [songs, members, saved] = await Promise.all([
    repo.getSongs(id),
    supabase.from('playlist_shared_users').select(owner ? 'shared_with_user_id, users!shared_with_user_id(id, email, display_name, avatar_url)' : 'shared_with_user_id, users!shared_with_user_id(id, display_name, avatar_url)').eq('playlist_id', id),
    userId ? supabase.from('playlist_bookmarks').select('playlist_id').eq('user_id', userId).eq('playlist_id', id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  if (members.error) throw members.error;
  if (saved.error) throw saved.error;
  const collaborators = (members.data || []).map((member) => ({ ...member.users, id: member.shared_with_user_id }));
  return {
    ...normalize({ ...row, collaborators, isBookmarked: Boolean(saved.data) }, songs, await loadOwner(row.user_id_creator)),
    isOwner: owner,
    canEdit: owner || collab,
  };
}

// Saving the same form twice (double click, retry after a slow response) must not create two
// playlists. The client sends one `requestKey` per form; the database keeps it unique per owner
// (migration 021) and this map also joins requests that are still running in this process.
const REQUEST_KEY = /^[A-Za-z0-9:_-]{8,120}$/u;
const CREATE_KEY_TTL_MS = 10 * 60 * 1000;
const recentCreates = new Map();

export function resetCreateRequestCache() { recentCreates.clear(); }

// Creates the playlist row once per (owner, requestKey): joins a request still running in this
// process, then relies on the unique index of migration 021.
async function createRowOnce(userId, input) {
  if (!input.requestKey) return { row: await repo.create(userId, input), deduplicated: false };
  const cacheKey = userId + ':' + input.requestKey;
  const now = Date.now();
  for (const [key, entry] of recentCreates) if (entry.expires <= now) recentCreates.delete(key);
  const cached = recentCreates.get(cacheKey);
  if (cached) {
    const id = await cached.promise;
    const row = await repo.findById(id);
    if (row && row.user_id_creator === userId) return { row, deduplicated: true };
  }
  const entry = { expires: now + CREATE_KEY_TTL_MS, row: null };
  entry.promise = repo.create(userId, input).then((row) => { entry.row = row; return String(row.id); });
  recentCreates.set(cacheKey, entry);
  try {
    await entry.promise;
  } catch (error) {
    recentCreates.delete(cacheKey);
    throw error;
  }
  return { row: entry.row, deduplicated: Boolean(entry.row.deduplicated) };
}

// One idempotent operation for "create a playlist with these songs" (create dialog, save queue,
// AI playlist). Songs are checked before anything is written, and nothing is ever rolled back:
// if the response is lost or appending fails, sending the same request again (same requestKey)
// returns the same playlist and appends only the songs that are still missing.
export async function createPlaylist(userId, input) {
  if (!input || typeof input.title !== 'string' || !input.title.trim() || input.title.trim().length > 80 || (input.description ?? '').length > 300) throw fail(400, 'VALIDATION_ERROR', 'Playlist name and description are invalid.');
  if (input.requestKey !== undefined && (typeof input.requestKey !== 'string' || !REQUEST_KEY.test(input.requestKey))) throw fail(400, 'VALIDATION_ERROR', 'requestKey is invalid.');
  if (input.songIds !== undefined && (!Array.isArray(input.songIds) || input.songIds.length > 100 || input.songIds.some((songId) => !['string', 'number'].includes(typeof songId)))) {
    throw fail(400, 'VALIDATION_ERROR', 'songIds must list at most 100 song IDs.');
  }
  let valid = [];
  if (input.songIds?.length) {
    ({ valid } = await repo.validateSongs(input.songIds));
    if (!valid.length) throw fail(422, 'SONG_NOT_IN_CATALOG', 'These songs are not in the AuraTune catalog, so they cannot be added to a playlist.');
  }
  const { row, deduplicated } = await createRowOnce(userId, input);
  if (valid.length) {
    try {
      await repo.appendSongs(row.id, userId, valid);
    } catch (error) {
      console.error('Playlist songs were not appended:', error.message);
      throw fail(503, 'PLAYLIST_SONGS_PENDING', 'Playlist đã được tạo nhưng chưa thêm đủ bài hát. Hãy lưu lại để hoàn tất.');
    }
  }
  const songs = valid.length || deduplicated ? await repo.getSongs(row.id) : [];
  const playlist = normalize(row, songs, await loadOwner(userId));
  return deduplicated ? { ...playlist, deduplicated: true } : playlist;
}

async function owned(id, userId) {
  const row = await repo.findById(id);
  if (!row || row.is_official) throw fail(404, 'NOT_FOUND', 'Playlist not found.');
  if (row.user_id_creator !== userId) throw fail(403, 'FORBIDDEN', 'Only the playlist owner can perform this action.');
  return row;
}

export async function updatePlaylist(id, userId, input) {
  await owned(id, userId);
  const patch = {};
  if ('title' in input) {
    if (typeof input.title !== 'string' || !input.title.trim() || input.title.trim().length > 80) throw fail(400, 'VALIDATION_ERROR', 'Playlist name must be between 1 and 80 characters.');
    patch.title = input.title.trim();
  }
  if ('description' in input) {
    if (typeof input.description !== 'string' || input.description.length > 300) throw fail(400, 'VALIDATION_ERROR', 'Description must be at most 300 characters.');
    patch.description = input.description.trim();
  }
  if ('coverUrl' in input) patch.cover_url = input.coverUrl || null;
  if ('cover' in input) patch.cover_key = input.cover || 'aurora';
  if ('status' in input) {
    if (!['Public', 'Private'].includes(input.status)) throw fail(400, 'VALIDATION_ERROR', 'Status must be Public or Private.');
    patch.status = input.status;
  }
  return normalize(await repo.update(id, patch), await repo.getSongs(id), await loadOwner(userId));
}

export async function deletePlaylist(id, userId) { await owned(id, userId); await repo.delete(id); }

export async function authorizeTrackEdit(id, userId) {
  const row = await repo.findById(id);
  if (!row || row.is_official) throw fail(404, 'NOT_FOUND', 'Playlist not found.');
  if (row.user_id_creator === userId || (row.is_collaborative && await repo.isCollaborator(id, userId))) return row;
  throw fail(403, 'FORBIDDEN', 'You cannot edit this playlist.');
}

export async function addSongs(id, userId, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 100) throw fail(400, 'VALIDATION_ERROR', 'Provide between 1 and 100 song IDs.');
  await authorizeTrackEdit(id, userId);
  const { added, invalid, songIds, duplicateIds = [] } = await repo.addSongs(id, userId, ids);
  if (!added && !duplicateIds.length && invalid) throw fail(422, 'SONG_NOT_IN_CATALOG', 'These songs are not in the AuraTune catalog, so they cannot be added to a playlist.');
  // Adding a song that is already there is not an error: the request is idempotent and the
  // client shows "Bài hát đã có trong playlist" from `duplicates`.
  return { id: String(id), added, songIds, duplicates: duplicateIds.length, duplicateIds };
}

// Applies a new order of the songs the client can see. Members hidden from the client (inactive
// in the catalog, or added by a collaborator after the client loaded the page) keep their slots,
// so the database still receives every member exactly once.
export function mergeVisibleOrder(memberIds, visibleOrder) {
  const members = memberIds.map(String);
  const requested = visibleOrder.map(String);
  const memberSet = new Set(members);
  if (new Set(requested).size !== requested.length || requested.some((songId) => !memberSet.has(songId))) return null;
  const moving = new Set(requested);
  let next = 0;
  return members.map((songId) => (moving.has(songId) ? requested[next++] : songId));
}
export async function removeSong(id, userId, songId) {
  await authorizeTrackEdit(id, userId);
  await repo.removeSong(id, songId);
  return { id: String(id), removedSongId: String(songId) };
}
export async function reorderSongs(id, userId, ids) {
  await authorizeTrackEdit(id, userId);
  if (!Array.isArray(ids) || ids.some((songId) => !isCatalogSongId(songId))) throw fail(400, 'VALIDATION_ERROR', 'songIds must be an array of catalog song IDs.');
  const order = mergeVisibleOrder(await repo.getMemberIds(id), ids);
  if (!order) throw fail(409, 'PLAYLIST_CHANGED', 'The playlist changed. Reload it and try again.');
  try {
    await repo.reorder(id, order);
  } catch (error) {
    if (error.code === '22023') throw fail(409, 'PLAYLIST_CHANGED', 'The playlist changed. Reload it and try again.');
    throw error;
  }
  return getPlaylist(id, userId);
}

// Owner-only "Gợi ý cho playlist này" (catalog songs not in the playlist, see playlistSuggestionService).
export async function getSuggestions(id, userId, limitInput, { catalog = homeRepository, now = () => new Date() } = {}) {
  const limit = parseSuggestionLimit(limitInput);
  if (limit === null) throw fail(400, 'VALIDATION_ERROR', `limit must be an integer between 1 and ${MAX_SUGGESTION_LIMIT}.`);
  await owned(id, userId);
  const since = new Date(now().getTime() - SUGGESTION_POPULARITY_DAYS * 24 * 60 * 60 * 1000);
  const [songs, memberIds, allSongs, playRows] = await Promise.all([
    repo.getSongs(id), repo.getMemberIds(id), catalog.listSongs(), catalog.listPlayRows(since),
  ]);
  const items = rankPlaylistSuggestions(songs, allSongs, countPlays(playRows), { memberIds, limit });
  return { id: String(id), items };
}

export async function setLiked(userId, songId, liked) {
  const db = supabase;
  if (!db) throw fail(503, 'INTERNAL_ERROR', 'Playlist storage is not configured.');
  if (!isCatalogSongId(songId)) throw fail(404, 'NOT_FOUND', 'Song not found in the AuraTune catalog.');
  const result = liked
    ? await db.from('user_liked_songs').upsert({ user_id: userId, song_id: songId }, { onConflict: 'user_id,song_id', ignoreDuplicates: true })
    : await db.from('user_liked_songs').delete().eq('user_id', userId).eq('song_id', songId);
  if (result.error?.code === '23503') throw fail(404, 'NOT_FOUND', 'Song not found in the AuraTune catalog.');
  if (result.error) throw result.error;
  return listLiked(userId);
}
export async function listLiked(userId) {
  const { data, error } = await supabase.from('user_liked_songs').select('song_id').eq('user_id', userId).order('liked_at');
  if (error) throw error;
  return (data || []).map((row) => String(row.song_id));
}

export async function bookmark(id, userId) {
  const playlist = await repo.findById(id);
  if (!playlist || playlist.status !== 'Public') throw fail(404, 'NOT_FOUND', 'Public playlist not found.');
  const result = await supabase.from('playlist_bookmarks').upsert({ user_id: userId, playlist_id: String(id) }, { onConflict: 'user_id,playlist_id', ignoreDuplicates: true });
  if (result.error) throw result.error;
  return { saved: true };
}

export async function setCollaboration(id, userId, enabled) {
  await owned(id, userId);
  await repo.setCollaboration(id, enabled);
  const data = await repo.findById(id);
  return normalize(data, await repo.getSongs(id), await loadOwner(userId));
}

export async function inviteCollaborator(id, userId, email) {
  await owned(id, userId);
  if (typeof email !== 'string') throw fail(400, 'VALIDATION_ERROR', 'Enter a valid email address.');
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) throw fail(400, 'VALIDATION_ERROR', 'Enter a valid email address.');
  const playlist = await repo.findById(id);
  if (!playlist?.is_collaborative) throw fail(400, 'VALIDATION_ERROR', 'Enable collaboration before inviting members.');
  const { data: target, error: lookupError } = await supabase.from('users').select('id, email, display_name, avatar_url').eq('email', normalizedEmail).maybeSingle();
  if (lookupError) throw lookupError;
  if (!target) throw fail(404, 'NOT_FOUND', 'This email does not belong to a registered AuraTune user.');
  if (target.id === userId) throw fail(400, 'VALIDATION_ERROR', 'The owner is already a playlist member.');
  const { error } = await supabase.from('playlist_shared_users').upsert({ playlist_id: String(id), shared_with_user_id: target.id }, { onConflict: 'playlist_id,shared_with_user_id', ignoreDuplicates: true });
  if (error) throw error;
  return target;
}
export async function removeCollaborator(id, userId, targetId) {
  await owned(id, userId);
  const { error } = await supabase.from('playlist_shared_users').delete().eq('playlist_id', id).eq('shared_with_user_id', targetId);
  if (error) throw error;
}

export async function generatePlaylist(prompt) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 200) throw fail(400, 'VALIDATION_ERROR', 'Prompt must be between 1 and 200 characters.');
  try {
    const response = await getPlaylistGeneration({ prompt: prompt.trim() });
    return await normalizeAiPlaylistResponse(response, prompt);
  } catch (error) {
    throw fail(503, 'AI_SERVICE_UNAVAILABLE', 'AI playlist generation is temporarily unavailable.');
  }
}
