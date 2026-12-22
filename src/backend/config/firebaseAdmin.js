import { initializeApp, getApps, getApp, applicationDefault, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import dotenv from 'dotenv';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDirectory = path.resolve(backendDirectory, '..');

// This module is evaluated before anything else in server.js, so it must load the
// same env files as the Supabase client (src/.env is the project's main env file).
// Otherwise Firebase Admin starts without a project ID or credentials and every
// Google sign-in token exchange fails.
const envFiles = [path.join(backendDirectory, '.env'), path.join(sourceDirectory, '.env')];
for (const envFile of envFiles) dotenv.config({ path: envFile, quiet: true });

/** Resolve a relative credentials path against the env file folders it may come from. */
export function resolveCredentialsPath(value, directories = [backendDirectory, sourceDirectory], exists = existsSync) {
  if (!value || path.isAbsolute(value)) return value;
  const candidates = directories.map((directory) => path.resolve(directory, value));
  return candidates.find((candidate) => exists(candidate)) || candidates[0];
}

/** Project ID for verifying ID tokens; the frontend's Firebase project is the same one. */
export function resolveFirebaseProjectId(env = process.env) {
  return env.FIREBASE_PROJECT_ID?.trim()
    || env.GOOGLE_CLOUD_PROJECT?.trim()
    || env.GCLOUD_PROJECT?.trim()
    || env.VITE_FIREBASE_PROJECT_ID?.trim()
    || undefined;
}

/**
 * Build the Admin credential. Hosted environments often cannot ship a key file,
 * so FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY are accepted as an alternative.
 */
export function resolveFirebaseCredential(env = process.env, projectId = resolveFirebaseProjectId(env)) {
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n').trim();
  if (clientEmail && privateKey) return cert({ projectId, clientEmail, privateKey });
  return applicationDefault();
}

function configurationError(message, cause) {
  // `app/` codes are what the sign-in controllers treat as server misconfiguration (503).
  return Object.assign(new Error(message, cause ? { cause } : undefined), { code: 'app/invalid-credential' });
}

/**
 * Create the Firebase Admin app from the environment. Kept out of module
 * evaluation: a malformed key or missing credentials file must fail only the
 * Firebase sign-in requests (as a configuration error), never the whole server.
 */
export function initializeFirebaseAdmin(env = process.env, { exists = existsSync } = {}) {
  if (env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
    env.GOOGLE_APPLICATION_CREDENTIALS = resolveCredentialsPath(env.GOOGLE_APPLICATION_CREDENTIALS.trim(), undefined, exists);
    if (!exists(env.GOOGLE_APPLICATION_CREDENTIALS)) {
      throw configurationError('GOOGLE_APPLICATION_CREDENTIALS points to a missing file. Check src/.env (or src/backend/.env).');
    }
  } else if (env.GOOGLE_APPLICATION_CREDENTIALS !== undefined) {
    // An empty value would make Google's default-credential lookup fail with a confusing error.
    delete env.GOOGLE_APPLICATION_CREDENTIALS;
  }

  const projectId = resolveFirebaseProjectId(env);
  if (!projectId) {
    console.warn('Firebase Admin has no project ID. Set FIREBASE_PROJECT_ID in src/.env; Google sign-in will fail until then.');
  }

  if (getApps().length) return getApp();
  let credential;
  try {
    credential = resolveFirebaseCredential(env, projectId);
  } catch (error) {
    // cert() rejects malformed FIREBASE_PRIVATE_KEY / FIREBASE_CLIENT_EMAIL values.
    throw configurationError('Firebase Admin credentials are invalid. Check FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.', error);
  }
  return initializeApp({ credential, projectId });
}

let cachedAuth = null;

/** Firebase Admin Auth, initialized on first use. A failed attempt is retried on the next call. */
export function getAdminAuth() {
  if (!cachedAuth) cachedAuth = getAuth(initializeFirebaseAdmin());
  return cachedAuth;
}

// Lazy stand-in for Firebase Admin Auth so importing this module never throws.
// Every Auth method (verifyIdToken, createUser, updateUser, ...) is forwarded to
// the real instance, which is created on first use; a configuration error then
// reaches only the caller (the Firebase routes answer it with a 503).
// verifyIdToken is an own async property so a failed initialization always
// arrives as a rejected promise, and tests can mock it with t.mock.method.
export const adminAuth = new Proxy({
  verifyIdToken: async (idToken, checkRevoked) => getAdminAuth().verifyIdToken(idToken, checkRevoked),
}, {
  get(target, property, receiver) {
    if (Object.prototype.hasOwnProperty.call(target, property)) return Reflect.get(target, property, receiver);
    // Inspection (util.inspect, await on the object) must not trigger initialization.
    if (typeof property === 'symbol' || property === 'then') return undefined;
    const auth = getAdminAuth();
    const value = Reflect.get(auth, property, auth);
    return typeof value === 'function' ? value.bind(auth) : value;
  },
});
