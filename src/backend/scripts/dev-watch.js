// Development runner: starts server.js and restarts it when a source file's content changes.
//
// Used instead of `node --watch`. On Windows, `node --watch` also restarts when NTFS only
// updates a file's last-access time, and it watches node_modules. Express loads
// iconv-lite/encodings lazily on the first JSON request (normally the first login); reading
// those files for the first time in over an hour updates their access time, so the server
// was restarted in the middle of that request and the frontend reported a connection error.
// This runner ignores node_modules and restarts only when a file's mtime or size changes.
// Changes to .env files, watched-root directory names, or this runner's configuration require
// manually restarting the dev process.
import { spawn } from 'node:child_process';
import { readdirSync, realpathSync, statSync, watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDirectory = path.resolve(backendDirectory, '..');
const entryFile = path.join(backendDirectory, 'server.js');
// The backend also imports modules from src/database and src/shared.
const WATCHED_ROOTS = ['backend', 'database', 'shared'].map((name) => path.join(sourceDirectory, name));
const IGNORED_DIRECTORIES = new Set(['node_modules', '.git', 'tests', 'coverage', 'dist']);
const WATCHED_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.json']);
const DEBOUNCE_MS = 200;

/** Whether a change to `file` (inside `root`) may affect the running server. */
export function isWatchedFile(file, root) {
  const relative = path.relative(root, file);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return false;
  const directories = relative.split(/[\\/]/).slice(0, -1);
  if (directories.some((name) => IGNORED_DIRECTORIES.has(name))) return false;
  return WATCHED_EXTENSIONS.has(path.extname(file).toLowerCase());
}

/** Content signature of a file; access time is deliberately left out. */
export function fileSignature(file, stat = statSync) {
  try {
    const stats = stat(file);
    return stats.isFile() ? `${stats.mtimeMs}:${stats.size}` : null;
  } catch {
    return null;
  }
}

/**
 * Remembers file signatures and reports whether an fs event really changed a file
 * (created, deleted, written). Events that only touch metadata such as the last-access
 * time return false.
 */
export function createChangeDetector(signatureOf = fileSignature) {
  const signatures = new Map();
  return {
    remember(file) {
      signatures.set(file, signatureOf(file));
    },
    hasChanged(file) {
      const previous = signatures.has(file) ? signatures.get(file) : null;
      const current = signatureOf(file);
      if (current === previous) return false;
      if (current === null) signatures.delete(file);
      else signatures.set(file, current);
      return true;
    },
  };
}

function rememberExistingFiles(directory, root, detector) {
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED_DIRECTORIES.has(entry.name)) rememberExistingFiles(fullPath, root, detector);
    } else if (isWatchedFile(fullPath, root)) {
      detector.remember(fullPath);
    }
  }
}

function run() {
  const detector = createChangeDetector();
  const pendingChanges = new Set();
  let child = null;
  let restartTimer = null;
  let stopping = false;
  let restartInProgress = false;
  let restartQueued = false;

  const startServer = () => {
    const current = spawn(process.execPath, [entryFile, ...process.argv.slice(2)], {
      cwd: process.cwd(),
      env: process.env,
      stdio: 'inherit',
    });
    child = current;
    current.on('exit', (code, signal) => {
      if (child !== current) return; // Stopped on purpose by restart().
      child = null;
      if (!stopping) {
        console.log(`[dev-watch] server.js exited (${signal || code}). Waiting for file changes before restarting...`);
      }
    });
  };

  const stopServer = () => new Promise((resolve) => {
    const current = child;
    child = null;
    if (!current || current.exitCode !== null || current.signalCode !== null) return resolve();
    current.once('exit', () => resolve());
    current.kill();
  });

  const restart = async () => {
    restartTimer = null;
    if (restartInProgress) {
      restartQueued = true;
      return;
    }

    restartInProgress = true;
    try {
      do {
        restartQueued = false;
        const changed = [...pendingChanges].map((file) => path.relative(sourceDirectory, file));
        pendingChanges.clear();
        console.log(`[dev-watch] Restarting 'server.js' (changed: ${changed.join(', ')})`);
        await stopServer();
        if (!stopping) startServer();
      } while (restartQueued && !stopping);
    } finally {
      restartInProgress = false;
    }
  };

  for (const root of WATCHED_ROOTS) {
    rememberExistingFiles(root, root, detector);
    let watcher;
    try {
      watcher = watch(root, { recursive: true });
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn(`[dev-watch] Cannot watch ${root}: ${error.message}`);
      continue;
    }
    watcher.on('change', (_eventType, fileName) => {
      if (!fileName) return;
      const file = path.join(root, fileName.toString());
      if (!isWatchedFile(file, root) || !detector.hasChanged(file)) return;
      pendingChanges.add(file);
      clearTimeout(restartTimer);
      restartTimer = setTimeout(restart, DEBOUNCE_MS);
    });
    watcher.on('error', (error) => console.warn(`[dev-watch] Watcher error on ${root}: ${error.message}`));
  }

  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    clearTimeout(restartTimer);
    await stopServer();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  startServer();
}

if (process.argv[1]) {
  try {
    if (realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) run();
  } catch {
    // A missing or inaccessible argv path cannot be this module's executable entry point.
  }
}
