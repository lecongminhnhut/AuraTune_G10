import { idFor } from './agentWorkflowBrowser.js';

export const indieIds = ['I1', 'I2', 'I3', 'I4', 'I5'].map(idFor);

export function playlistFixtures(state, initial = []) {
  const items = new Map();
  const receipts = new Map();
  const writes = [];
  let nextId = 600;
  let omitRead = false;
  let hide = false;
  const add = ({ title, ownerId = 'listener-a', trackIds = [], status = 'Private' }) => {
    const id = String(nextId++);
    const entry = { id, title, ownerId, trackIds, status, revision: 0, description: '', collaborators: [] };
    items.set(id, entry);
    return entry;
  };
  for (const value of initial) add(value);

  const model = entry => ({
    ...entry, canEdit: entry.ownerId === state.person, isOwner: entry.ownerId === state.person,
    membershipComplete: true, songs: entry.trackIds.map(songId => ({
      song_id: songId, title: ['A', 'B', 'C', 'Q', 'X', 'I1', 'I2', 'I3', 'I4', 'I5'].find(title => idFor(title) === songId),
    })),
  });
  const etag = entry => '"playlist-' + entry.revision + '"';
  const available = entry => entry?.ownerId === state.person || entry?.status === 'Public';

  state.routes = async ({ route, request, path, method, payload, reply }) => {
    if (path === '/users/me/playlists') {
      await reply([...items.values()].filter(entry => entry.ownerId === state.person && !hide).map(model));
      return true;
    }
    if (path.startsWith('/users/me/playlist-creation-receipts/')) {
      const key = decodeURIComponent(path.split('/').at(-1));
      const receipt = receipts.get(state.person + '/' + key);
      await reply(receipt && items.has(receipt.id) ? { status: 'created', id: receipt.id }
        : { status: receipt ? 'deleted' : 'unrecorded' });
      return true;
    }
    if (path === '/playlists' && method === 'POST') {
      const key = request.headers()['idempotency-key'];
      const scope = state.person + '/' + key;
      const receipt = receipts.get(scope);
      const fingerprint = JSON.stringify(payload);
      writes.push({ operation: 'create', key, payload });
      if (receipt && receipt.fingerprint !== fingerprint) { await reply(null, 409); return true; }
      const entry = receipt ? items.get(receipt.id) : add({ title: payload.title, ownerId: state.person });
      if (!entry) { await reply(null, 410); return true; }
      receipts.set(scope, { id: entry.id, fingerprint });
      if (state.faults.delete('lost-create')) { await route.abort(); return true; }
      await reply({ id: entry.id }, 201);
      return true;
    }
    const match = /^\/playlists\/(\d+)(\/.*)?$/u.exec(path);
    if (!match) return false;
    const entry = items.get(match[1]);
    if (!available(entry) || hide) { await reply(null, 404); return true; }
    if (method === 'GET') {
      if (omitRead) { omitRead = false; await reply(null, 503); return true; }
      await reply(model(entry), 200, { ETag: etag(entry) });
      return true;
    }
    if (entry.ownerId !== state.person) { await reply(null, 403); return true; }
    const revision = request.headers()['if-match'];
    if (state.faults.delete('stale-add')) entry.revision++;
    if (revision !== etag(entry)) { await reply(null, 412); return true; }

    if (method === 'POST' && match[2] === '/songs') {
      writes.push({ operation: 'add', id: entry.id, payload, revision });
      if (state.faults.delete('partial-add')) {
        entry.trackIds.push(payload.songIds[0]);
        entry.revision++;
        await route.abort();
        return true;
      }
      for (const songId of payload.songIds) {
        if (entry.trackIds.includes(songId)) continue;
        const anchor = payload.placements?.find(record => record.songId === songId)?.beforeSongId;
        if (anchor && entry.trackIds.includes(anchor)) entry.trackIds.splice(entry.trackIds.indexOf(anchor), 0, songId);
        else entry.trackIds.push(songId);
      }
      entry.revision++;
      if (state.faults.delete('lost-add')) {
        omitRead = true;
        await route.abort();
        return true;
      }
    } else if (method === 'PUT') {
      writes.push({ operation: 'edit', id: entry.id, payload, revision });
      Object.assign(entry, payload);
      entry.revision++;
    } else if (method === 'DELETE' && !match[2]) {
      writes.push({ operation: 'delete', id: entry.id, revision });
      if (state.faults.delete('lost-delete')) {
        hide = true;
        await route.abort();
        return true;
      }
      items.delete(entry.id);
      await reply({ id: entry.id, deleted: true });
      return true;
    }
    await reply({ id: entry.id });
    return true;
  };
  return { items, writes, modify(entry, trackIds) { entry.trackIds = trackIds; entry.revision++; } };
}
