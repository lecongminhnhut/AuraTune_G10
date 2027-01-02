import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../utils/authHelpers.js';
import { db } from '../repositories/authRepository.js';
import { db as memDb } from '../db.js';

// Follow capabilities use the existing signed access token, with authoritative
// account/session checks inside the same database transaction as the operation.
// No in-memory fallback or optional session is permitted on these endpoints.
export function authenticateFollowToken(req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  const fail = code => res.status(401).json({success:false,message:'Authentication required',data:null,error:{code,details:[]}});
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
  if (!match) return fail('UNAUTHORIZED');
  try {
    const payload = jwt.verify(match[1], JWT_SECRET, {algorithms:['HS256']});
    if (typeof payload.user_id !== 'string' || !payload.user_id || typeof payload.session_id !== 'string' || !payload.session_id) return fail('UNAUTHORIZED');
    req.followPrincipal = {userId:payload.user_id,sessionId:payload.session_id,device:req.headers['user-agent'] || null};
    next();
  } catch(error) { return fail(error.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED'); }
}

export function authenticateStudioToken(req,res,next) {
  return authenticateFollowToken(req,res,()=>{req.studioPrincipal=req.followPrincipal;next();});
}

export async function authenticateWorkflowToken(req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  const reject = (status, code) => res.status(status).json({
    success: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn', data: null, error: { code, details: [] },
  });
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
  if (!match) return reject(401, 'UNAUTHORIZED');
  let claims;
  try {
    claims = jwt.verify(match[1], JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return reject(401, 'UNAUTHORIZED');
  }
  const { user_id: userId, session_id: sessionId } = claims;
  if (typeof userId !== 'string' || !userId || typeof sessionId !== 'string' || !sessionId) {
    return reject(401, 'UNAUTHORIZED');
  }
  try {
    const [session, user] = await Promise.all([db.findSessionById(sessionId), db.findUserById(userId)]);
    const now = Date.now();
    if (!user || user.is_banned || session?.user_id !== user.id || session.is_revoked ||
        !(Date.parse(session.expires_at) > now && Date.parse(session.inactive_at) > now) ||
        (session.device_info && session.device_info !== req.headers['user-agent'])) {
      return reject(401, 'UNAUTHORIZED');
    }
    req.user = { id: userId, user_id: userId, session_id: sessionId, device: req.headers['user-agent'] || null, role: user.role };
  } catch {
    return reject(503, 'AUTH_STORAGE_UNAVAILABLE');
  }
  return next();
}

export async function verifyBearerSession(req, { requireUser = false, requireSession = false, allowMissingSession = false } = {}) {
  const authorization = req.headers?.authorization || '';
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);

  if (!match) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Access Token is required' };
  }

  let payload;
  try {
    payload = jwt.verify(match[1], JWT_SECRET, {
      algorithms: ['HS256']
    });
  } catch {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Invalid or expired Access Token' };
  }

  const userId = payload.user_id || payload.id || payload.sub;
  const sessionId = payload.session_id;

  if (!userId) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Invalid Access Token payload' };
  }

  if (requireSession && !sessionId) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Session is invalid, expired or revoked' };
  }

  let session;
  let user;
  try {
    if (sessionId) {
      session = (await db.findSessionById(sessionId)) || memDb.findSessionById(sessionId);
    }
    user = (await db.findUserById(userId)) || memDb.findUserById(userId);
  } catch (error) {
    console.error('Authentication database lookup failed:', error.message);
    if (sessionId) {
      session = memDb.findSessionById(sessionId);
    }
    user = memDb.findUserById(userId);
    if (!user) {
      return { ok: false, status: 503, code: 'SERVICE_UNAVAILABLE', message: 'Authentication storage is unavailable.' };
    }
  }

  if (sessionId && session) {
    if (
      session.user_id !== (user?.id || userId) ||
      session.is_revoked ||
      (session.device_info && req.headers['user-agent'] && session.device_info !== req.headers['user-agent']) ||
      Date.now() >= Date.parse(session.expires_at) ||
      Date.now() >= Date.parse(session.inactive_at)
    ) {
      return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Session is invalid, expired or revoked' };
    }
  } else if (sessionId && !session && !allowMissingSession) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Session is invalid, expired or revoked' };
  }

  if (requireUser && !user) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Account is unavailable' };
  }

  if (user && user.is_banned) {
    return { ok: false, status: 401, code: 'ACCOUNT_BANNED', message: 'Account is unavailable' };
  }

  return { ok: true, payload, user, session };
}

export async function authenticateToken(req, res, next) {
  const isStatsRoute =
    req.baseUrl?.startsWith('/api/v1/users/me/stats') ||
    req.originalUrl?.includes('/stats') ||
    req.path?.includes('/stats');

  const isAgentRoute =
    req.baseUrl?.startsWith('/api/v1/agent') ||
    req.originalUrl?.includes('/agent') ||
    req.path?.includes('/agent');
  const isAlbumSaveRoute = /\/(?:users\/me\/saved-albums|albums\/[^/]+\/save)(?:$|\?)/.test(req.originalUrl || '');

  const isMoodRoute =
    req.baseUrl?.includes('/mood-context') ||
    req.originalUrl?.includes('/mood-context') ||
    req.path?.includes('/mood-context');

  const isRecommendationRoute =
    req.baseUrl?.startsWith('/api/v1/recommendations') ||
    req.originalUrl?.includes('/recommendations') ||
    req.path?.includes('/recommendations');

  const isPlaylistRoute =
    req.originalUrl?.startsWith('/api/v1/playlists') ||
    req.originalUrl?.startsWith('/api/v1/users/me/playlists') ||
    req.originalUrl?.startsWith('/api/v1/users/me/liked-songs') ||
    req.originalUrl?.startsWith('/api/v1/songs/') ||
    req.originalUrl?.startsWith('/api/v1/comments/') ||
    req.originalUrl?.startsWith('/api/v1/users/me/history');

  const sendUnauthorized = (legacyMsg) => {
    if (isMoodRoute) {
      return res.status(401).json({
        success: false,
        message: 'Yêu cầu đăng nhập để nhận gợi ý theo tâm trạng',
        data: null,
        error: {
          code: 'UNAUTHORIZED',
          details: []
        }
      });
    }
    if (isRecommendationRoute) {
      return res.status(401).json({
        success: false,
        message: 'Yêu cầu đăng nhập để nhận gợi ý cá nhân hóa',
        data: null,
        error: {
          code: 'UNAUTHORIZED',
          details: []
        }
      });
    }
    if (isStatsRoute) {
      return res.status(401).json({
        success: false,
        message: 'Yêu cầu đăng nhập để truy cập thông tin phân tích',
        data: null,
        error: {
          code: 'UNAUTHORIZED',
          details: []
        }
      });
    }
    if (isAgentRoute) {
      return res.status(401).json({
        success: false,
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn',
        data: null,
        error: {
          code: 'UNAUTHORIZED',
          details: []
        }
      });
    }
    if (isPlaylistRoute) {
      return res.status(401).json({ success: false, message: 'Authentication is required.', data: null, error: { code: 'UNAUTHORIZED', details: [] } });
    }
    return res.status(401).json({
      status: 'error',
      message: legacyMsg
    });
  };

  const verification = await verifyBearerSession(req, {
    allowMissingSession: isAgentRoute || isStatsRoute || isRecommendationRoute,
  });

  if (!verification.ok) {
    if (verification.status === 503) {
      return res.status(503).json({ status: 'error', message: verification.message });
    }
    if (verification.code === 'ACCOUNT_BANNED' && isRecommendationRoute) {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa',
        data: null,
        error: {
          code: 'ACCOUNT_BANNED',
          details: []
        }
      });
    }
    return sendUnauthorized(verification.message);
  }

  const { payload, user } = verification;
  const userId = payload.user_id || payload.id || payload.sub;

  req.user = {
    ...payload,
    id: userId,
    user_id: userId,
    role: user?.role || payload.role || 'listener'
  };

  next();
}
