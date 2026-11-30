function requireValue(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing staging configuration: ${name}`);
  return value;
}

function httpsOrigin(name) {
  const value = requireValue(name);
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || url.protocol !== 'https:' || value.replace(/\/$/, '') !== url.origin) {
    throw new Error(`${name} must be an HTTPS origin`);
  }
  return url;
}

function claims(token) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  } catch {
    return {};
  }
}

async function request(label, url, options) {
  try {
    return await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error(`${label} could not reach its configured endpoint`);
  }
}

async function json(label, response, status = 200) {
  if (response.status !== status) {
    throw new Error(`${label} returned HTTP ${response.status}, expected ${status}`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`${label} returned invalid JSON`);
  }
}

async function smoke() {
  const backend = httpsOrigin('STAGING_BACKEND_URL');
  const supabase = httpsOrigin('STAGING_SUPABASE_URL');
  const publicKey = requireValue('STAGING_SUPABASE_PUBLISHABLE_KEY');
  const artistId = requireValue('STAGING_ARTIST_ID');
  const userId = requireValue('STAGING_AURATUNE_USER_ID');
  const projectId = requireValue('STAGING_FIREBASE_PROJECT_ID');
  const apiKey = requireValue('STAGING_FIREBASE_API_KEY');
  const email = requireValue('STAGING_FIREBASE_EMAIL');
  const password = requireValue('STAGING_FIREBASE_PASSWORD');

  const publishable = publicKey.startsWith('sb_publishable_');
  if (!publishable && claims(publicKey).role !== 'anon') {
    throw new Error('Use a Supabase publishable or legacy anon key for staging');
  }
  if (!/^-?\d{1,19}$/.test(artistId)) throw new Error('Invalid STAGING_ARTIST_ID');

  const usersUrl = new URL('/rest/v1/users', supabase);
  usersUrl.searchParams.set('select', 'id');
  usersUrl.searchParams.set('id', `eq.${userId}`);
  const anonHeaders = { apikey: publicKey };
  if (!publishable) anonHeaders.Authorization = `Bearer ${publicKey}`;
  const anon = await request('Supabase anonymous read', usersUrl, { headers: anonHeaders });
  const rows = await json('Supabase anonymous read', anon, anon.status === 403 ? 403 : 200);
  const blocked = anon.status === 403 ? rows?.code === '42501' : Array.isArray(rows) && rows.length === 0;
  if (!blocked) {
    throw new Error('Supabase exposed the staging smoke user to anonymous reads');
  }

  const artistUrl = new URL(`/api/v1/artists/${artistId}`, backend);
  const artist = await json('AuraTune artist read', await request('AuraTune artist read', artistUrl));
  if (artist.data?.id !== artistId) throw new Error('AuraTune returned the wrong staging artist');

  const signInUrl = new URL('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword');
  signInUrl.searchParams.set('key', apiKey);
  const signIn = await request('Firebase staging sign-in', signInUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const { idToken } = await json('Firebase staging sign-in', signIn);
  const identity = claims(idToken);
  if (identity.aud !== projectId || identity.iss !== `https://securetoken.google.com/${projectId}`
      || identity.email_verified !== true) {
    throw new Error('Firebase sign-in did not return a verified user for the staging project');
  }

  const userAgent = 'AuraTune staging smoke test';
  const exchanged = await request('AuraTune token exchange', new URL('/api/v1/auth/firebase/exchange', backend), {
    method: 'POST',
    headers: {
      authorization: `Bearer ${idToken}`,
      'content-type': 'application/json',
      'user-agent': userAgent,
    },
    body: '{}',
  });
  const refreshCookie = exchanged.headers.getSetCookie()
    .find(cookie => cookie.startsWith('auratune_refresh_token='))?.split(';', 1)[0];
  try {
    const session = await json('AuraTune token exchange', exchanged);
    if (session.data?.user?.id !== userId || !session.data?.session?.access_token || !refreshCookie) {
      throw new Error('AuraTune did not return a session for the configured staging account');
    }

    const me = await request('AuraTune session read', new URL('/api/v1/auth/me', backend), {
      headers: {
        authorization: `Bearer ${session.data.session.access_token}`,
        'user-agent': userAgent,
      },
    });
    if ((await json('AuraTune session read', me)).data?.id !== userId) {
      throw new Error('AuraTune returned the wrong user for the staging session');
    }
  } finally {
    if (refreshCookie) {
      const logout = await request('AuraTune staging logout', new URL('/api/v1/auth/logout', backend), {
        method: 'POST',
        headers: { cookie: refreshCookie, 'user-agent': userAgent },
      });
      await json('AuraTune staging logout', logout);
    }
  }
  console.log('Staging Supabase access, Firebase token exchange and AuraTune session passed');
}

smoke().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
