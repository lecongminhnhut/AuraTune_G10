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

if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = resolveCredentialsPath(process.env.GOOGLE_APPLICATION_CREDENTIALS.trim());
  if (!existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)) {
    throw new Error('GOOGLE_APPLICATION_CREDENTIALS points to a missing file. Check src/.env (or src/backend/.env).');
  }
} else if (process.env.GOOGLE_APPLICATION_CREDENTIALS !== undefined) {
  // An empty value would make Google's default-credential lookup fail with a confusing error.
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
}

const projectId = resolveFirebaseProjectId();
if (!projectId) {
  console.warn('Firebase Admin has no project ID. Set FIREBASE_PROJECT_ID in src/.env; Google sign-in will fail until then.');
}

const firebaseAdminApp = getApps().length
  ? getApp()
  : initializeApp({
      credential: resolveFirebaseCredential(process.env, projectId),
      projectId,
    });

export const adminAuth = getAuth(firebaseAdminApp);

export default firebaseAdminApp;
