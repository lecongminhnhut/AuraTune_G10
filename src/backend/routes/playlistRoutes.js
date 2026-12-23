import { Router } from 'express';
import { authenticateToken, authenticateWorkflowToken } from '../middleware/authMiddleware.js';
import { handle, operations } from '../controllers/playlistController.js';

const router = Router();
const run = (operation, { auth = true, status, message } = {}) => (req, res) => {
  req.operation = operation;
  if (status) req.successStatus = status;
  if (message) req.successMessage = message;
  return handle(req, res);
};
const auth = (req, res, next) => authenticateToken(req, res, next);
// Reading one playlist: anyone may read a public playlist; with a token, the owner and
// collaborators can also read a private one (without this the owner got 404).
const optionalAuth = (req, res, next) => (/^Bearer\s+\S+/i.test(req.headers.authorization || '') ? authenticateToken(req, res, next) : next());
const createAuth = (req, res, next) =>
  (Object.hasOwn(req.headers, 'idempotency-key') ? authenticateWorkflowToken : auth)(req, res, next);
const conditionalAuth = (req, res, next) => {
  req.playlistConditional = Object.hasOwn(req.headers, 'if-match') || Object.hasOwn(req.body ?? {}, 'placements');
  return (req.playlistConditional ? authenticateWorkflowToken : auth)(req, res, next);
};
const readAuth = (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  return (req.query.view === 'workflow' ? authenticateWorkflowToken : optionalAuth)(req, res, next);
};

router.get('/users/me/playlists', auth, run(operations.list));
router.get('/playlists', run(operations.publicList));
router.get('/users/me/liked-songs', auth, run(operations.liked));
router.get('/users/me/playlist-creation-receipts/:key', authenticateWorkflowToken, run(operations.receipt));
router.post('/playlists', createAuth, run(operations.create, { status: 201 }));
router.get('/playlists/:id', readAuth, run(operations.get, { auth: false }));
router.put('/playlists/:id', conditionalAuth, run(operations.update));
router.delete('/playlists/:id', conditionalAuth, run(operations.remove));
router.post('/playlists/:id/songs', conditionalAuth, run(operations.addSongs));
router.delete('/playlists/:id/songs', authenticateWorkflowToken, run(operations.removeSongs));
router.delete('/playlists/:id/songs/:songId', conditionalAuth, run(operations.removeSong));
router.put('/playlists/:id/songs/order', conditionalAuth, run(operations.reorderSongs));
router.get('/playlists/:id/suggestions', (req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); }, auth, run(operations.suggestions));
router.put('/songs/:songId/like', auth, run(operations.like));
router.delete('/songs/:songId/like', auth, run(operations.unlike));
router.put('/playlists/:id/bookmark', auth, run(operations.bookmark));
router.put('/playlists/:id/collaboration', auth, run(operations.collaboration));
router.post('/playlists/:id/collaborators', auth, run(operations.invite, { status: 201 }));
router.post('/playlists/:id/invite-links', auth, run(operations.inviteLink, { status: 201 }));
router.get('/users/me/playlist-invitations', auth, run(operations.invitations));
router.get('/playlist-invitations/:token', auth, run(operations.invitationPreview));
router.post('/playlist-invitations/:token/respond', auth, run(operations.respondInvitation));
router.delete('/playlists/:id/collaborators/:userId', auth, run(operations.removeCollaborator));
router.post('/playlists/ai-generate', auth, run(operations.generate));

export default router;
