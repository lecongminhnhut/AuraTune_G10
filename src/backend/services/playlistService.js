import { supabase } from '../../database/supabaseClient.js';
import { createHash, randomBytes } from 'node:crypto';
import { isCatalogSongId, playlistRepository as repo } from '../repositories/playlistRepository.js';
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
    // The If-Match workflow needs migrations 012_playlist_workflows.sql and 024 (RPCs plus the
    // playlists.workflow_revision column). Without them the RPC fails with "function does not
    // exist" (42883 / PGRST202) or "column does not exist" (42703), which used to surface as a
    // plain 500. Report it as 503 with a code the client can recognise and fall back on.
    if (isWorkflowSchemaMissing(error)) throw workflowUnavailable();
    throw error;
  }
}

export const WORKFLOW_UNAVAILABLE_CODE = 'PLAYLIST_WORKFLOW_UNAVAILABLE';
const isWorkflowSchemaMissing = (error) => ['42883', 'PGRST202'].includes(error?.code) ||
  (['42703', 'PGRST204'].includes(error?.code) && /workflow_revision/u.test(String(error?.message ?? '')));
const workflowUnavailable = () => fail(503, WORKFLOW_UNAVAILABLE_CODE,
  'Playlist workflow is not installed. Apply migrations 012_playlist_workflows.sql and 024_playlist_invitation_and_history_retry_fixes.sql.');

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

// Add/remove take at most 100 songs per request, but a reorder sends the whole playlist,
// which can grow past 100 through several adds. The If-Match revision still guards it.
export const MAX_REORDER_IDS = 5000;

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
        new Set(ids).size !== ids.length || ids.length > (action === 'reorder' ? MAX_REORDER_IDS : 100) || action !== 'reorder' && !ids.length ||
        Object.keys(input).some(field => field !== 'songIds' && !(action === 'add' && field === 'placements'))) throw invalidWorkflowInput();
    if (input.placements !== undefined && (!Array.isArray(input.placements) || input.placements.length !== ids.length ||
        input.placements.some((entry, index) => !entry || entry.songId !== ids[index] || !Object.hasOwn(entry, 'beforeSongId') ||
          Object.keys(entry).length !== 2 || entry.beforeSongId !== null && (typeof entry.beforeSongId !== 'string' || !isCatalogSongId(entry.beforeSongId))))) {
      throw invalidWorkflowInput();
    }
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

// One idempotent operation for "create a playlist with these songs" (create dialog, save queue,
// AI playlist). The client sends one `requestKey` per save and repeats it when it does not know
// whether the save arrived. The database stores the playlist, its songs and the key together
// (migration 030), so a known key means a finished save: sending it again returns that playlist as
// it is now, and never brings back a song the listener has removed since.
const REQUEST_KEY = /^[A-Za-z0-9:_-]{8,120}$/u;

export async function createPlaylist(userId, input) {
  if (!input || typeof input.title !== 'string' || !input.title.trim() || input.title.trim().length > 80 || (input.description ?? '').length > 300) throw fail(400, 'VALIDATION_ERROR', 'Playlist name and description are invalid.');
  if (input.requestKey !== undefined && (typeof input.requestKey !== 'string' || !REQUEST_KEY.test(input.requestKey))) throw fail(400, 'VALIDATION_ERROR', 'requestKey is invalid.');
  if (input.songIds !== undefined && (!Array.isArray(input.songIds) || input.songIds.length > 100 || input.songIds.some((songId) => !['string', 'number'].includes(typeof songId)))) {
    throw fail(400, 'VALIDATION_ERROR', 'songIds must list at most 100 song IDs.');
  }
  // Looked up before the songs are checked: a finished save stays finished even if one of its songs
  // has left the catalog since.
  const finished = input.requestKey ? await repo.findByRequestKey(userId, input.requestKey) : null;
  let row = finished && { ...finished, deduplicated: true };
  if (!row) {
    let valid = [];
    if (input.songIds?.length) {
      ({ valid } = await repo.validateSongs(input.songIds));
      if (!valid.length) throw fail(422, 'SONG_NOT_IN_CATALOG', 'These songs are not in the AuraTune catalog, so they cannot be added to a playlist.');
    }
    try {
      row = await repo.createWithSongs(userId, input, valid);
    } catch (error) {
      if (!valid.length) throw error;
      console.error('Playlist was not saved:', error.message);
      throw fail(503, 'PLAYLIST_NOT_SAVED', 'Chưa lưu được playlist cùng các bài hát. Hãy lưu lại; playlist sẽ không bị tạo trùng.');
    }
  }
  const songs = input.songIds?.length || row.deduplicated ? await repo.getSongs(row.id) : [];
  const playlist = normalize(row, songs, await loadOwner(userId));
  return row.deduplicated ? { ...playlist, deduplicated: true } : playlist;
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

export async function inviteCollaborator(id, userId, email, { client = supabase } = {}) {
  await owned(id, userId);
  if (typeof email !== 'string') throw fail(400, 'VALIDATION_ERROR', 'Enter a valid email address.');
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) throw fail(400, 'VALIDATION_ERROR', 'Enter a valid email address.');
  const playlist = await repo.findById(id);
  if (!playlist?.is_collaborative) throw fail(400, 'VALIDATION_ERROR', 'Enable collaboration before inviting members.');
  const { data: target, error: lookupError } = await client.from('users').select('id, email, display_name, avatar_url').eq('email', normalizedEmail).maybeSingle();
  if (lookupError) throw lookupError;
  if (!target) throw fail(404, 'NOT_FOUND', 'Không tìm thấy người dùng với email này.');
  if (target.id === userId) throw fail(400, 'VALIDATION_ERROR', 'The owner is already a playlist member.');
  if (await repo.isCollaborator(id, target.id)) {
    throw fail(409, 'ALREADY_COLLABORATOR', 'Người dùng này đã là cộng tác viên của playlist.');
  }
  // UC-060-012 EX-02: check + insert atomically inside create_playlist_invitation (migration 031)
  // so concurrent invites cannot create duplicate pending rows.
  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const { data, error } = await client.rpc('create_playlist_invitation', {
    p_playlist_id: String(id), // bigint: Number would round a large ID
    p_invited_by: userId,
    p_invited_user_id: target.id,
    p_invited_email: normalizedEmail,
    p_invite_token: token,
    p_token_hash: tokenHash,
  });
  if (error) {
    if (error.code === '23505') {
      throw fail(409, 'ALREADY_INVITED', 'Người dùng này đã được mời và chưa trả lời.');
    }
    throw error;
  }
  if (data?.error === 'not_found') throw fail(404, 'NOT_FOUND', 'Không tìm thấy playlist.');
  if (data?.error === 'forbidden') throw fail(403, 'FORBIDDEN', 'Only the playlist owner can invite collaborators.');
  if (data?.error === 'not_collaborative') throw fail(400, 'VALIDATION_ERROR', 'Enable collaboration before inviting members.');
  if (data?.error === 'already_collaborator') {
    throw fail(409, 'ALREADY_COLLABORATOR', 'Người dùng này đã là cộng tác viên của playlist.');
  }
  if (data?.error === 'already_invited') {
    throw fail(409, 'ALREADY_INVITED', 'Người dùng này đã được mời và chưa trả lời.');
  }
  return { id: target.id, displayName: target.display_name, email: target.email, status: 'pending' };
}

export async function createPlaylistInviteLink(id, userId) {
  await owned(id, userId);
  const playlist = await repo.findById(id);
  if (!playlist?.is_collaborative) throw fail(400, 'VALIDATION_ERROR', 'Enable collaboration before inviting members.');
  const token = randomBytes(32).toString('base64url');
  const { error } = await supabase.from('playlist_invitations').insert({ playlist_id: String(id), invited_by: userId, invite_token: token, token_hash: createHash('sha256').update(token).digest('hex') });
  if (error) throw error;
  return { token };
}

export async function listPlaylistInvitations(user) {
  const { data, error } = await supabase.from('playlist_invitations').select('invitation_id,playlist_id,invited_by,status,created_at,expires_at,invite_token,playlists!inner(name,is_collaborative),users!playlist_invitations_invited_by_fkey(display_name)').eq('invited_user_id', user.id).eq('status','pending').eq('playlists.is_collaborative', true).gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false});
  if (error) throw error;
  return (data || []).map(row => ({ id: row.invitation_id, token: row.invite_token, playlistId: String(row.playlist_id), playlistTitle: row.playlists?.name || 'Playlist', invitedBy: row.users?.display_name || 'Người dùng AuraTune', createdAt: row.created_at }));
}

export async function getPlaylistInvitationPreview(token, user) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{32,100}$/.test(token)) throw fail(404,'NOT_FOUND','Invitation not found.');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const { data: invite, error } = await supabase.from('playlist_invitations').select('playlist_id,invited_user_id,status,expires_at,invited_by,playlists!inner(is_collaborative)').eq('token_hash',tokenHash).eq('playlists.is_collaborative', true).maybeSingle();
  if (error) throw error;
  if (!invite || invite.status !== 'pending' || Date.parse(invite.expires_at) <= Date.now()) throw fail(404,'NOT_FOUND','Invitation is invalid or expired.');
  if (invite.invited_user_id && invite.invited_user_id !== user.id) throw fail(403,'FORBIDDEN','This invitation belongs to another user.');
  const row = await repo.findById(String(invite.playlist_id));
  if (!row) throw fail(404,'NOT_FOUND','Playlist not found.');
  const owner = await loadOwner(row.user_id_creator);
  return { playlistId: String(row.playlist_id), title: row.name || row.title || 'Playlist', description: row.description || '', coverUrl: row.cover_url || null, cover: row.cover_key || 'aurora', owner: owner?.display_name || 'Người dùng AuraTune' };
}

export async function respondToPlaylistInvitation(token, user, accept) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{32,100}$/.test(token)) throw fail(404,'NOT_FOUND','Invitation not found.');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const { data, error } = await supabase.rpc('respond_to_playlist_invitation', { p_token_hash: tokenHash, p_user_id: user.id, p_accept: Boolean(accept) });
  if (error) throw error;
  if (data?.error === 'forbidden') throw fail(403,'FORBIDDEN','This invitation belongs to another user.');
  if (data?.error || !data?.playlist_id) throw fail(404,'NOT_FOUND','Invitation is invalid, expired, or collaboration is disabled.');
  return { accepted: Boolean(data.accepted), playlistId: String(data.playlist_id) };
}
export async function removeCollaborator(id, userId, targetId) {
  await owned(id, userId);
  const { error: invitationError } = await supabase.from('playlist_invitations').update({ status: 'revoked' }).eq('playlist_id', id).eq('invited_user_id', targetId).eq('status', 'pending');
  if (invitationError) throw invitationError;
  const { error } = await supabase.from('playlist_shared_users').delete().eq('playlist_id', id).eq('shared_with_user_id', targetId);
  if (error) throw error;
}

export async function generatePlaylist(prompt, { managedMediaReady = false } = {}) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 200) throw fail(400, 'VALIDATION_ERROR', 'Prompt must be between 1 and 200 characters.');
  try {
    const response = await getPlaylistGeneration({ prompt: prompt.trim() });
    return await normalizeAiPlaylistResponse(response, prompt, { managedMediaReady });
  } catch (error) {
    throw fail(503, 'AI_SERVICE_UNAVAILABLE', 'AI playlist generation is temporarily unavailable.');
  }
}
