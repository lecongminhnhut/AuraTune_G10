import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { createChangeDetector, fileSignature, isWatchedFile } from '../scripts/dev-watch.js';

const root = path.resolve('/project/src/backend');

test('dev-watch ignores node_modules, tests and non-source files', () => {
  assert.equal(isWatchedFile(path.join(root, 'controllers', 'authController.js'), root), true);
  assert.equal(isWatchedFile(path.join(root, 'server.js'), root), true);
  assert.equal(isWatchedFile(path.join(root, 'node_modules', 'iconv-lite', 'encodings', 'index.js'), root), false);
  assert.equal(isWatchedFile(path.join(root, 'tests', 'auth.test.js'), root), false);
  assert.equal(isWatchedFile(path.join(root, 'evaluation', 'notes.md'), root), false);
  assert.equal(isWatchedFile(path.resolve('/elsewhere/file.js'), root), false);
});

test('dev-watch file signature ignores the last-access time', () => {
  const stat = (atimeMs) => () => ({ isFile: () => true, mtimeMs: 1000, size: 42, atimeMs });
  assert.equal(fileSignature('a.js', stat(1)), fileSignature('a.js', stat(999999)));
  assert.equal(fileSignature('missing.js', () => { throw Object.assign(new Error('gone'), { code: 'ENOENT' }); }), null);
});

test('dev-watch restarts only when file content metadata changes', () => {
  const signatures = new Map([['server.js', '1000:42']]);
  const detector = createChangeDetector((file) => signatures.get(file) ?? null);
  detector.remember('server.js');

  // An fs event caused only by a last-access update leaves mtime and size unchanged.
  assert.equal(detector.hasChanged('server.js'), false);

  signatures.set('server.js', '2000:43');
  assert.equal(detector.hasChanged('server.js'), true);
  assert.equal(detector.hasChanged('server.js'), false);

  signatures.set('routes/new.js', '3000:1');
  assert.equal(detector.hasChanged('routes/new.js'), true, 'a new file counts as a change');

  signatures.delete('server.js');
  assert.equal(detector.hasChanged('server.js'), true, 'a deleted file counts as a change');
});
