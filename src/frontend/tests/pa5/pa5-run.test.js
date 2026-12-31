import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

// Exercise the actual CLI and Node TAP output without starting a database or changing PA5 evidence.
function rehearse(t, checks, args = []) {
  const root = mkdtempSync(path.join(tmpdir(), 'pa5-run-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const e2e = path.join(root, 'src/frontend/e2e')
  const docs = path.join(root, 'docs/test/pa5')
  mkdirSync(e2e, { recursive: true })
  mkdirSync(docs, { recursive: true })
  copyFileSync(new URL('../../e2e/pa5-run.mjs', import.meta.url), path.join(e2e, 'pa5-run.mjs'))
  writeFileSync(path.join(docs, 'case-index.csv'),
    'case_id,group_id,batch,planned_mode\nPA5-TC-020-001-01,020,HUY-1,Fixture\n')
  writeFileSync(path.join(e2e, 'pa5-020-example.spec.js'),
    "const test = require('node:test')\n" + checks.map((body, i) =>
      `test('PA5-TC-020-001-01 check ${i}', t => { ${body} })`).join('\n'))
  const env = { ...process.env, PA5_LIVE: '1', PA5_LIVE_A: 'Lockout' }
  delete env.NODE_TEST_CONTEXT
  const result = spawnSync(process.execPath, ['src/frontend/e2e/pa5-run.mjs', 'HUY-1', ...args], { cwd: root, env, encoding: 'utf8' })
  assert.ifError(result.error)
  if (!args.length) assert.equal(result.stderr, '')
  return result
}

test('PA5 requires all checks to pass and keeps fixture runs isolated', t => {
  const run = rehearse(t, ['', "if (process.env.PA5_LIVE || process.env.PA5_LIVE_A) throw Error('live settings inherited')"])
  assert.equal(run.status, 0, run.stdout)
  assert.match(run.stdout, /1 cases, Pass 1/)
})

test('PA5 never counts a partial skip as Pass', t => {
  const run = rehearse(t, ['', 't.skip()'])
  assert.equal(run.status, 1)
  assert.match(run.stdout, /1 cases, Chưa chạy 1/)
  assert.doesNotMatch(run.stdout, /Pass|đều đạt/)
})

test('PA5 failure takes priority over skipped checks and exits nonzero', t => {
  const run = rehearse(t, ["throw Error('example failure')", 't.skip()'])
  assert.equal(run.status, 1)
  assert.match(run.stdout, /1 cases, Fail 1/)
})

test('PA5 reports a failed rehearsal to the caller', t => {
  const run = rehearse(t, ['', "throw Error('example failure')"])
  assert.equal(run.status, 1)
  assert.match(run.stdout, /1 cases, Fail 1/)
})

test('PA5 --only selects a case and rejects unrelated IDs before running', t => {
  const selected = rehearse(t, [''], ['--only=020-001-01'])
  assert.equal(selected.status, 0)
  assert.match(selected.stdout, /1 cases, Pass 1/)
  const unknown = rehearse(t, [''], ['--only=040-003-07'])
  assert.equal(unknown.status, 1)
  assert.match(unknown.stderr, /must belong to the requested batches/)
})
