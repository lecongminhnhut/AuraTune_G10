import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

// Exercise the actual CLI and Node TAP output without starting a database or changing PA5 evidence.
function rehearse(t, checks, args = [], prepare = () => {}) {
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
  prepare(root, docs)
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

// A small repository with the result book, as --record needs it.
const git = (root, ...command) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...command], { cwd: root }).status, 0, command.join(' '))
const book = (root, docs) => {
  for (const folder of ['results', 'bugs', 'evidence/runs']) mkdirSync(path.join(docs, folder), { recursive: true })
  writeFileSync(path.join(docs, 'results/huy.md'), '| Ca |\n| --- |\n\n## Ca chưa chạy hoặc bị chặn\n\n| [PA5-TC-020-001-01](x) | Chưa chạy |\n')
  writeFileSync(path.join(docs, 'bugs/huy.md'), '')
  git(root, 'init', '-q')
  git(root, 'add', '-A')
  git(root, 'commit', '-qm', 'build')
}

test('PA5 records the build that the cases started with', t => {
  const head = root => spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim()
  let root
  const run = rehearse(t, [''], ['--record'], (folder, docs) => { root = folder; book(folder, docs) })
  assert.equal(run.status, 0, run.stderr)
  const results = readFileSync(path.join(root, 'docs/test/pa5/results/huy.md'), 'utf8')
  assert.match(results, new RegExp('PA5-RUN-020-001-01-01.*`' + head(root) + '`.*\\| Pass \\|'))
  assert.doesNotMatch(results, /Chưa chạy \|/)
})

test('PA5 records nothing when the code was edited before or during the run', t => {
  const before = rehearse(t, [''], ['--record'], (root, docs) => { book(root, docs); writeFileSync(path.join(root, 'src/frontend/e2e/late.js'), '') })
  assert.equal(before.status, 1)
  assert.match(before.stderr, /Nothing was run/)
  let root
  const during = rehearse(t, ["require('node:fs').writeFileSync(require('node:path').join(__dirname, 'late.js'), '')"], ['--record'], (folder, docs) => { root = folder; book(folder, docs) })
  assert.equal(during.status, 1)
  assert.match(during.stderr, /Nothing was recorded/)
  assert.doesNotMatch(readFileSync(path.join(root, 'docs/test/pa5/results/huy.md'), 'utf8'), /PA5-RUN/)
})
