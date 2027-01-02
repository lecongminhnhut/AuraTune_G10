/**
 * Session API Client Interceptor & Auth Service Client (Spec 011, 012, 013)
 * Connects Frontend directly to Backend Server endpoints (http://localhost:5000/api/v1/auth)
 */

export const API_BASE_URL = typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
  ? import.meta.env.VITE_API_BASE_URL
  : 'http://localhost:5000/api/v1';

let sharedAuthContext = {};
let refreshInFlight = null;
let authGeneration = 0;

export function invalidateAuthRequests() { authGeneration++; refreshInFlight = null; }
export function currentAuthIdentity() {
  const identity = sharedAuthContext.getSessionIdentity?.();
  return identity ? `${authGeneration}/${identity}` : null;
}

export function sessionIdentity(session) {
  if (!session || session.source !== 'backend' || !session.token) return null;
  try {
    const segment = session.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(segment));
    if (!claims.user_id || !claims.session_id || claims.user_id !== session.userId) return null;
    return `${session.userId}/${claims.user_id}/${claims.session_id}`;
  } catch { return null; }
}

export async function verifyWorkflowSession(signal) {
  if (!currentAuthIdentity()) return false;
  const response = await apiFetch('/agent/session', { method: 'GET', cache: 'no-store', signal });
  return response.status === 204;
}

export function configureAuthContext(authContext = {}) {
  invalidateAuthRequests();
  sharedAuthContext = authContext;
}

function captureAuthOrigin(authContext) {
  const generation = authGeneration;
  const getOrigin = () => authContext.getSessionIdentity?.() ?? authContext.getAccessToken?.() ?? null;
  const origin = getOrigin();
  const assertOrigin = () => {
    if (generation !== authGeneration || getOrigin() !== origin) {
      throw new DOMException('Session changed', 'AbortError');
    }
  };
  return { generation, origin, assertOrigin };
}

async function refreshWithConflictRetry(refresh, assertOrigin) {
  assertOrigin();
  let result = await refresh();
  assertOrigin();
  if (result?.code === 'SESSION_REFRESH_CONFLICT') {
    result = await refresh();
    assertOrigin();
  }
  return result;
}

export async function apiFetch(url, options = {}, authContext = sharedAuthContext) {
  const { retryUnauthorized = true, ...requestOptions } = options;
  const { getAccessToken, refreshSession, onSessionRevoked } = authContext;
  const { generation, origin, assertOrigin } = captureAuthOrigin(authContext);
  const assertRequest = () => {
    assertOrigin();
    if (options.signal?.aborted) throw new DOMException('Request aborted', 'AbortError');
  };

  const fullUrl = url.startsWith('http') ? url : `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const currentToken = getAccessToken ? getAccessToken() : null;
  if (currentToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${currentToken}`);
  }

  const fetchOptions = {
    ...requestOptions,
    headers,
    credentials: 'include', // Transmit HttpOnly Refresh Token cookie
  };

  try {
    let response = await fetch(fullUrl, fetchOptions);
    assertRequest();

    const isCredentialRequest = /\/auth\/(?:login|register|forgot-password|reset-password|refresh|firebase\/exchange|oauth\/(?:login|callback))(?:$|\?)/.test(fullUrl);
    if (
      retryUnauthorized &&
      response.status === 401 &&
      refreshSession &&
      !isCredentialRequest &&
      (currentToken || headers.has('Authorization'))
    ) {
      if (!refreshInFlight || refreshInFlight.origin !== origin || refreshInFlight.generation !== generation) {
        const active = { origin, generation };
        active.promise = Promise.resolve().then(() => refreshWithConflictRetry(refreshSession, assertOrigin))
          .finally(() => { if (refreshInFlight === active) refreshInFlight = null; });
        refreshInFlight = active;
      }
      const refreshResult = await refreshInFlight.promise;
      assertRequest();
      if (refreshResult && refreshResult.ok && refreshResult.accessToken) {
        headers.set('Authorization', `Bearer ${refreshResult.accessToken}`);
        response = await fetch(fullUrl, { ...fetchOptions, headers });
        assertRequest();
      } else if (refreshResult?.temporary) {
        // Nobody said that the session has ended. A 401 would send the listener to the login page, so the
        // caller gets an error that it can retry.
        return new Response(JSON.stringify({
          success: false, message: 'Chưa làm mới được phiên đăng nhập. Vui lòng thử lại.', data: null,
          error: { code: 'SESSION_REFRESH_UNAVAILABLE', details: [] },
        }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      } else {
        if (onSessionRevoked) {
          onSessionRevoked(refreshResult?.message || 'Phiên làm việc hết hạn. Vui lòng đăng nhập lại.');
        }
      }
    }

    return response;
  } catch (error) {
    throw error;
  }
}

export const authApi = {
  async forgotPassword(email) {
    const res = await apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
    return res.json();
  },

  async resetPassword(token, new_password) {
    const res = await apiFetch('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, new_password }) });
    return res.json();
  },

  async firebaseExchange(firebaseIdToken, termsAccepted = false, displayName) {
    if (!firebaseIdToken) {
      throw new Error('Firebase ID Token is required');
    }

    const response = await apiFetch('/auth/firebase/exchange', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${firebaseIdToken}`
      },
      body: JSON.stringify({
        terms_accepted: termsAccepted === true,
        display_name: typeof displayName === 'string' ? displayName.trim() : undefined,
      })
    });

    // A proxy or crashed backend can answer with HTML; keep the HTTP status then.
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      const error = new Error(
        result.message || 'Firebase Token Exchange failed'
      );
      error.status = response.status;
      error.code = result.code;
      throw error;
    }

    return result;
  },

  async register(data) {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async login(data) {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async oauthLogin(provider, redirectUrl) {
    const res = await apiFetch('/auth/oauth/login', {
      method: 'POST',
      body: JSON.stringify({ provider, redirect_url: redirectUrl }),
    });
    return res.json();
  },

  async oauthCallback(data) {
    const res = await apiFetch('/auth/oauth/callback', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async oauthUnlink(provider, token) {
    const res = await apiFetch('/auth/oauth/unlink', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ provider }),
    });
    return res.json();
  },

  async linkFacebook(firebaseIdToken, accessToken) {
    const res = await apiFetch('/auth/oauth/link-facebook', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-Firebase-ID-Token': firebaseIdToken,
      },
    });
    return res.json();
  },

  async refresh() {
    const res = await apiFetch('/auth/refresh', {
      method: 'POST',
    });
    // Only 401 and 403 say that the session has ended. Everything else can work again a moment later,
    // also a 2xx answer without a session in it, such as the HTML page of a proxy.
    const payload = (await res.json().catch(() => null)) ?? {};
    const renewed = res.ok && payload.status === 'success' && Boolean(payload.data?.access_token);
    return renewed || [401, 403].includes(res.status) ? payload : { ...payload, temporary: true };
  },

  async restoreSession() {
    const { assertOrigin } = captureAuthOrigin(sharedAuthContext);
    return refreshWithConflictRetry(authApi.refresh, assertOrigin);
  },

  async logout() {
    const res = await apiFetch('/auth/logout', {
      method: 'POST',
    });
    return res.json();
  },

  async logoutAll(token) {
    const res = await apiFetch('/auth/logout-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async getSessions(token) {
    const res = await apiFetch('/auth/sessions', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async getMe(token) {
    const res = await apiFetch('/auth/me', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  /** Update the signed-in user's display name; resolves to the API user object. */
  async updateMe({ displayName }) {
    const res = await apiFetch('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ display_name: displayName }),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok || !result.success || !result.data) {
      const error = new Error(result.message || 'Không thể cập nhật hồ sơ lúc này.');
      error.status = res.status;
      error.code = result.code;
      throw error;
    }
    return result.data;
  }
};

const readAlbumEnvelope = async (response) => {
  const payload = await response.json();
  if (!payload || typeof payload.success !== 'boolean' || !('data' in payload) || !('error' in payload)) {
    throw new Error('Invalid album save API response.');
  }
  return payload;
};

export const albumApi = {
  async getSavedAlbums({ signal } = {}) {
    return readAlbumEnvelope(await apiFetch('/users/me/saved-albums', { method: 'GET', cache: 'no-store', signal }));
  },

  async saveAlbum(albumId, { signal } = {}) {
    return readAlbumEnvelope(await apiFetch(`/albums/${encodeURIComponent(albumId)}/save`, { method: 'PUT', signal }));
  },

  async removeSavedAlbum(albumId, { signal } = {}) {
    return readAlbumEnvelope(await apiFetch(`/albums/${encodeURIComponent(albumId)}/save`, { method: 'DELETE', signal }));
  },
};

