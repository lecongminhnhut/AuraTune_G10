import * as service from '../services/playlistService.js';

const ok = (res, data, status = 200, message = 'Playlist request completed.') => res.status(status).json({ success: true, message, data, error: null });
export async function handle(req, res) {
  try {
    const data = await req.operation(req);
    if (req.playlistRevision !== undefined) {
      res.set('ETag', service.playlistEtag(req.playlistRevision));
      res.set('Cache-Control', 'private, no-store');
    }
    return ok(res, data, req.successStatus || 200, req.successMessage);
  } catch (error) {
    const status = error.status || (error.code === 'STORAGE_UNAVAILABLE' ? 503 : 500);
    const code = error.code || (status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : status === 503 ? 'INTERNAL_ERROR' : 'INTERNAL_ERROR');
    if (status >= 500) console.error('Playlist API failed:', error.message);
    return res.status(status).json({ success: false, message: status >= 500 ? 'Có lỗi xảy ra. Vui lòng thử lại.' : error.message, data: null, error: { code, details: [] } });
  }
}

export const operations = {
  list: (req) => service.listLibrary(req.user.id),
  publicList: () => service.listPublicPlaylists(),
  get: async (req) => {
    if (req.query.view !== 'workflow') return service.getPlaylist(req.params.id, req.user?.id);
    const { revision, detail } = await service.getWorkflowPlaylist(req.user, req.params.id);
    req.playlistRevision = revision;
    return detail;
  },
  receipt: (req) => service.getWorkflowPlaylistReceipt(req.user, req.params.key),
  create: (req) => Object.hasOwn(req.headers, 'idempotency-key')
    ? service.createWorkflowPlaylist(req.user, req.get('Idempotency-Key'), req.body)
    : service.createPlaylist(req.user.id, req.body),
  update: (req) => req.playlistConditional
    ? service.mutateWorkflowPlaylist(req.user, req.params.id, 'edit', req.get('If-Match'), req.body || {})
    : service.updatePlaylist(req.params.id, req.user.id, req.body || {}),
  remove: async (req) => {
    if (req.playlistConditional) return service.mutateWorkflowPlaylist(req.user, req.params.id, 'delete', req.get('If-Match'));
    await service.deletePlaylist(req.params.id, req.user.id);
    return { id: req.params.id };
  },
  addSongs: (req) => req.playlistConditional
    ? service.mutateWorkflowPlaylist(req.user, req.params.id, 'add', req.get('If-Match'), req.body || {})
    : service.addSongs(req.params.id, req.user.id, req.body?.songIds),
  removeSong: (req) => req.playlistConditional
    ? service.mutateWorkflowPlaylist(req.user, req.params.id, 'remove', req.get('If-Match'), { songIds: [req.params.songId] })
    : service.removeSong(req.params.id, req.user.id, req.params.songId),
  removeSongs: (req) => service.mutateWorkflowPlaylist(req.user, req.params.id, 'remove', req.get('If-Match'), req.body || {}),
  reorderSongs: (req) => req.playlistConditional
    ? service.mutateWorkflowPlaylist(req.user, req.params.id, 'reorder', req.get('If-Match'), req.body || {})
    : service.reorderSongs(req.params.id, req.user.id, req.body?.songIds),
  suggestions: (req) => service.getSuggestions(req.params.id, req.user.id, req.query.limit),
  liked: (req) => service.listLiked(req.user.id),
  like: (req) => service.setLiked(req.user.id, req.params.songId, true),
  unlike: (req) => service.setLiked(req.user.id, req.params.songId, false),
  bookmark: (req) => service.bookmark(req.params.id, req.user.id),
  collaboration: (req) => service.setCollaboration(req.params.id, req.user.id, req.body?.enabled),
  invite: (req) => service.inviteCollaborator(req.params.id, req.user.id, req.body?.email),
  inviteLink: (req) => service.createPlaylistInviteLink(req.params.id, req.user.id),
  invitations: (req) => service.listPlaylistInvitations(req.user),
  invitationPreview: (req) => service.getPlaylistInvitationPreview(req.params.token, req.user),
  respondInvitation: (req) => service.respondToPlaylistInvitation(req.params.token, req.user, req.body?.accept === true),
  removeCollaborator: async (req) => { await service.removeCollaborator(req.params.id, req.user.id, req.params.userId); return { removed: true }; },
  generate: (req) => service.generatePlaylist(req.body?.prompt, { managedMediaReady: Boolean(req.app?.locals?.managedMediaReady) }),
};
