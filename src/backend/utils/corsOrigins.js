const LOOPBACK_ORIGIN = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;

/**
 * Decide which browser origins may call the API with credentials.
 * CORS_ALLOWED_ORIGINS (comma separated) always wins. Without it, production
 * allows no cross-origin callers, and development allows any loopback origin:
 * Vite moves to 5174, 5175… when 5173 is busy, and a rejected origin surfaces in
 * the browser only as a failed fetch (for example a failed Google sign-in).
 */
export function createOriginPolicy(env = process.env) {
  const configured = env.CORS_ALLOWED_ORIGINS
    ? env.CORS_ALLOWED_ORIGINS.split(',').map((origin) => origin.trim().replace(/\/+$/, '')).filter(Boolean)
    : null;
  const production = env.NODE_ENV === 'production';
  return (origin) => {
    if (!origin) return true;
    if (configured) return configured.includes(origin);
    return !production && LOOPBACK_ORIGIN.test(origin);
  };
}
