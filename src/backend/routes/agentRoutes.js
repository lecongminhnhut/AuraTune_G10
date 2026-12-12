import { Router } from 'express';
import { authenticateToken, authenticateWorkflowToken } from '../middleware/authMiddleware.js';
import { getAgentHealth, streamAgentChat } from '../controllers/agentController.js';

const router = Router();

// GET /api/v1/agent/health - Public health probe
router.get('/health', getAgentHealth);

// POST /api/v1/agent/chat - Protected SSE chat stream
const authenticateChat = (req, res, next) =>
  (Object.hasOwn(req.body ?? {}, 'protocolVersion') ? authenticateWorkflowToken : authenticateToken)(req, res, next);
router.post('/chat', authenticateChat, streamAgentChat);

router.get('/session', authenticateWorkflowToken, (_req, res) => {
  res.set('Cache-Control', 'private, no-store').status(204).end();
});

export default router;
