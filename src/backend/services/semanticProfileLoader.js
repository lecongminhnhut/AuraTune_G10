import { verifyBearerSession } from '../middleware/authMiddleware.js'

export async function loadSemanticProfile(req, { verifySession = verifyBearerSession } = {}) {
  const result = await verifySession(req, { requireUser: true, requireSession: true })
  if (!result.ok) return { error: result }
  const { user } = result
  return {
    profile: {
      name: user.name ?? null,
      display_name: user.display_name ?? user.displayName ?? null,
      email: user.email ?? null,
    },
  }
}
