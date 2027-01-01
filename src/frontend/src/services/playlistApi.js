import { apiFetch } from './sessionApiClient.js';
import { mergeVisibleOrder } from '../utils/playlistEditing.js';

async function requestWithHeaders(path, options = {}) {
  const response = await apiFetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success === false) {
    const error = new Error(payload?.message || 'Playlist service is unavailable.');
    error.status = response.status;
    error.code = payload?.error?.code;
    throw error;
  }
  return { data: payload?.data, etag: response.headers.get('ETag') };
}

export const WORKFLOW_UNAVAILABLE_CODE = 'PLAYLIST_WORKFLOW_UNAVAILABLE';
const request = async (path, options) => (await requestWithHeaders(path, options)).data;
const workflowPath = id => '/playlists/' + encodeURIComponent(id);
const workflowWrite = (path, method, revision, body, signal) => request(path, {
  method, signal, headers: { 'If-Match': revision }, retryUnauthorized: false,
  ...(body ? { body: JSON.stringify(body) } : {}),
});

export const playlistApi = {
  workflowGet: (id, signal) => requestWithHeaders(workflowPath(id) + '?view=workflow', { signal, cache: 'no-store' }),
  workflowCreate: (key, body, signal) => request('/playlists', {
    method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key }, retryUnauthorized: false, signal,
  }),
  workflowReceipt: (key, signal) => request('/users/me/playlist-creation-receipts/' + encodeURIComponent(key), { signal, cache: 'no-store' }),
  workflowAdd: (id, rev, body, signal) => workflowWrite(workflowPath(id) + '/songs', 'POST', rev, body, signal),
  workflowUpdate: (id, rev, body, signal) => workflowWrite(workflowPath(id), 'PUT', rev, body, signal),
  workflowDelete: (id, rev, signal) => workflowWrite(workflowPath(id), 'DELETE', rev, null, signal),
  workflowRemove: (id, rev, songIds, signal) => songIds.length === 1
    ? workflowWrite(workflowPath(id) + '/songs/' + encodeURIComponent(songIds[0]), 'DELETE', rev, null, signal)
    : workflowWrite(workflowPath(id) + '/songs', 'DELETE', rev, { songIds }, signal),
  workflowReorder: (id, rev, songIds, signal) => workflowWrite(workflowPath(id) + '/songs/order', 'PUT', rev, { songIds }, signal),
  list: (options) => request('/users/me/playlists', options),
  get: (id, options) => request(`/playlists/${encodeURIComponent(id)}`, options),
  create: (playlist) => request('/playlists', { method: 'POST', body: JSON.stringify(playlist) }),
  update: (id, patch) => request(`/playlists/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(patch) }),
  remove: (id) => request(`/playlists/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addSongs: (id, songIds) => request(`/playlists/${encodeURIComponent(id)}/songs`, { method: 'POST', body: JSON.stringify({ songIds }) }),
  removeSong: (id, songId) => request(`/playlists/${encodeURIComponent(id)}/songs/${encodeURIComponent(songId)}`, { method: 'DELETE' }),
  // Plain PUT without If-Match: the server merges the visible order into the full member list
  // and answers 409 PLAYLIST_CHANGED when the membership no longer matches.
  legacyReorder: (id, songIds) => request(`/playlists/${encodeURIComponent(id)}/songs/order`, { method: 'PUT', body: JSON.stringify({ songIds }) }),
  reorder: async (id, songIds) => {
    let current
    try {
      current = await playlistApi.workflowGet(id)
    } catch (error) {
      // Databases without migration 012_playlist_workflows.sql cannot serve the revision-checked
      // workflow (503 PLAYLIST_WORKFLOW_UNAVAILABLE). Use the plain reorder endpoint instead.
      if (error?.status === 503 && error?.code === WORKFLOW_UNAVAILABLE_CODE) return playlistApi.legacyReorder(id, songIds)
      throw error
    }
    try {
      return await playlistApi.workflowReorder(id, current.etag, songIds)
    } catch (error) {
      // A transport error can arrive after the server committed. Read the current
      // revision and only treat the request as successful if that exact order is live.
      // Never replay an old order against a newer revision.
      if (error?.name === 'AbortError' || error?.status || !/failed to fetch|networkerror/i.test(error?.message || '')) throw error
      try {
        // GET ?view=workflow returns the playlist detail itself as `data`.
        const latest = await playlistApi.workflowGet(id)
        const liveIds = latest?.data?.trackIds
        const expected = mergeVisibleOrder(current.data?.trackIds, songIds)
        if (expected && Array.isArray(liveIds) && liveIds.length === expected.length &&
            liveIds.every((songId, index) => String(songId) === expected[index])) {
          return latest.data
        }
      } catch {
        // Keep the original ambiguous write error when readback is unavailable.
      }
      throw error
    }
  },
  suggestions: (id, options = {}) => request(`/playlists/${encodeURIComponent(id)}/suggestions${options.limit ? `?limit=${encodeURIComponent(options.limit)}` : ''}`, { signal: options.signal, cache: 'no-store' }),
  liked: (options) => request('/users/me/liked-songs', options),
  setLiked: (songId, liked, options) => request(`/songs/${encodeURIComponent(songId)}/like`, { ...options, method: liked ? 'PUT' : 'DELETE' }),
  bookmark: (id, options) => request(`/playlists/${encodeURIComponent(id)}/bookmark`, { ...options, method: 'PUT' }),
  setCollaboration: (id, enabled) => request(`/playlists/${encodeURIComponent(id)}/collaboration`, { method: 'PUT', body: JSON.stringify({ enabled }) }),
  invite: (id, email) => request(`/playlists/${encodeURIComponent(id)}/collaborators`, { method: 'POST', body: JSON.stringify({ email }) }),
  createInviteLink: (id) => request(`/playlists/${encodeURIComponent(id)}/invite-links`, { method: 'POST' }),
  invitations: () => request('/users/me/playlist-invitations', { cache: 'no-store' }),
  invitationPreview: (token) => request(`/playlist-invitations/${encodeURIComponent(token)}`, { cache: 'no-store' }),
  respondInvitation: (token, accept) => request(`/playlist-invitations/${encodeURIComponent(token)}/respond`, { method: 'POST', body: JSON.stringify({ accept }) }),
  removeCollaborator: (id, userId) => request(`/playlists/${encodeURIComponent(id)}/collaborators/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  generate: (prompt) => request('/playlists/ai-generate', { method: 'POST', body: JSON.stringify({ prompt }) }),
};

export default playlistApi;
