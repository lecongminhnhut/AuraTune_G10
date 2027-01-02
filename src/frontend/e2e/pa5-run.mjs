// PA5-32 (Group 10): run the batches of Nguyễn Thanh Huy and write their run records.
//
//   node docs/test/pa5/local-stack/start.mjs --data huy     in another window, with the AI service for HUY-1
//   node src/frontend/e2e/pa5-run.mjs HUY-1                 rehearsal: prints the outcome of each case
//   node src/frontend/e2e/pa5-run.mjs HUY-1 --record        also writes the evidence file and docs/test/pa5/results/huy.md
//
//   node src/frontend/e2e/pa5-run.mjs HUY-2 --only=040-003-07 --record  rerun just one case
// Cases planned as "Live service" run on that stack, the others on prepared answers, as case-index.csv says.
// A case passes only when every test that carries its ID passes. "chờ chốt" checks count as failures.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const frontend = path.join(root, 'src/frontend')
const read = file => readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n')
const args = process.argv.slice(2)
const record = args.includes('--record')
const batches = args.filter(name => /^HUY-\d$/.test(name))
if (!batches.length || batches.some(batch => !/^HUY-[1-4]$/.test(batch))) { console.error('Name at least one batch, for example HUY-1.'); process.exit(1) }

// Touch screens and the share sheet are imitated here. huy.md accepts these cases only from a fitting device.
const NEEDS_DEVICE = { '020-001-06': 'cảm ứng', '040-002-09': 'cảm ứng', '040-006-05': 'cảm ứng', '040-007-05': 'bảng chia sẻ', '040-007-06': 'bảng chia sẻ' }

const [head, ...lines] = read('docs/test/pa5/case-index.csv').trim().split('\n').map(line => line.split(','))
const selected = new Set(args.filter(arg => arg.startsWith('--only=')).flatMap(arg => arg.slice(7).split(',')))
const cases = lines.map(cells => Object.fromEntries(head.map((name, i) => [name, cells[i]]))).filter(row =>
  batches.includes(row.batch) && (!selected.size || selected.has(row.case_id.slice(7))))
if (selected.size && selected.size !== cases.length) {
  console.error('Every --only ID must belong to the requested batches, for example --only=040-003-07.')
  process.exit(1)
}
const live = row => row.planned_mode.startsWith('Live')
const files = readdirSync(path.join(frontend, 'e2e')).filter(name => /^pa5-0\d0.*\.spec\.js$/.test(name))
const holds = new Map(files.map(name => [name, read(`src/frontend/e2e/${name}`)]))
for (const row of cases) {
  row.short = row.case_id.slice(7)
  const found = files.filter(name => holds.get(name).includes(`test('${row.case_id} `))
  row.file = found.find(name => name.includes('-live') === (live(row) && row.group_id === '020')) ?? found.find(name => !name.includes('-live'))
  if (!row.file) { console.error(`${row.case_id} has no test.`); process.exit(1) }
}

// Up to three processes on the stack at a time. No two of them change the same rows, and playlists are saved as Lockout.
const part = (name, rows, env = {}) => ({ name, rows, env })
const pick = (uc, isLive) => cases.filter(row => live(row) === isLive && uc.some(prefix => row.short.startsWith(prefix)))
const second = { PA5_LIVE: '1', PA5_LIVE_A: 'Lockout' }
const rounds = [
  [part('live 020', pick(['020'], true), { PA5_LIVE: '1' }), part('live 040-001, 003', pick(['040-001', '040-003'], true), second),
    part('fixture 020-001 to 003', pick(['020-001', '020-002', '020-003'], false)), part('fixture 020-004, 005', pick(['020-004', '020-005'], false))],
  [part('live 040-002', pick(['040-002'], true), second), part('live 040-004, 006', pick(['040-004', '040-006'], true), second), part('live 040-007', pick(['040-007'], true), second),
    part('fixture 040-001 to 007', pick(['040-001', '040-002', '040-003', '040-004', '040-005', '040-006', '040-007'], false))],
  [part('live 040-005', pick(['040-005'], true), { PA5_LIVE: '1' }), part('live 040-008 to 010', pick(['040-008', '040-009', '040-010'], true), { PA5_LIVE: '1' }),
    part('fixture 040-008 to 010', pick(['040-008', '040-009', '040-010'], false))],
  [part('live 050-001 to 003', pick(['050-001', '050-002', '050-003'], true), { PA5_LIVE: '1' }), part('live 050-004 to 006', pick(['050-004', '050-005', '050-006'], true), { PA5_LIVE: '1' }),
    part('live 050-007', pick(['050-007'], true), second), part('fixture 050', pick(['050'], false))],
].map(round => round.filter(({ rows }) => rows.length)).filter(round => round.length)
const planned = rounds.flat().flatMap(({ rows }) => rows)
if (planned.length !== cases.length) { console.error('Not every case has a place in the run.', cases.filter(row => !planned.includes(row)).map(row => row.short)); process.exit(1) }

let processFailed = false
const outcomes = new Map(cases.map(row => [row.case_id, { tests: [], notes: [] }]))
function run({ name, rows, env }) {
  return new Promise((resolve) => {
    const pattern = rows.map(row => row.case_id).join('|')
    const child = spawn(process.execPath, ['--test', '--test-reporter=tap', `--test-name-pattern=${pattern}`, ...new Set(rows.map(row => `e2e/${row.file}`))], { cwd: frontend, env: { ...process.env, PA5_LIVE: '', PA5_LIVE_A: '', ...env } })
    let tap = ''
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { tap += chunk })
    // Wait for the last TAP output, even after the child has exited.
    child.on('close', (code) => {
      if (code !== 0) processFailed = true
      let current = null
      for (const line of tap.split('\n')) {
        const [, state, title] = /^(ok|not ok) \d+ - (.*)$/.exec(line) ?? []
        if (state) {
          const id = /^PA5-TC-\d{3}-\d{3}-\d{2}/.exec(title)?.[0]
          current = rows.some(row => row.case_id === id) ? outcomes.get(id) : null
          if (/# (?:SKIP|TODO)\b/i.test(title)) current?.tests.push({ title, state: 'skipped' })
          else current?.tests.push({ title, state: state === 'ok' ? 'passed' : 'failed' })
        } else if (/^ {2}error: /.test(line) || /^ {4}\S/.test(line)) current?.tests.at(-1).state === 'failed' && current.notes.push(line.trim())
        else if (/^# (ACTUAL|recommended|play →|stream answers)/.test(line)) current?.notes.push(line.slice(2).trim())
      }
      console.log(`done  ${name}`)
      resolve()
    })
  })
}

// The build is named before the first case, so a commit or an edit during the run cannot change what the record says.
const git = (...command) => execFileSync('git', command, { cwd: root, encoding: 'utf8' }).trim()
const sha = record ? git('rev-parse', '--short', 'HEAD') : ''
const edited = () => git('status', '--porcelain', '--', 'src')
if (record && edited()) { console.error('src has uncommitted changes, so no build can be named. Nothing was run.'); process.exit(1) }

const started = new Date()
if (cases.some(live)) {
  const answer = await fetch('http://localhost:5000/api/health').catch(() => null)
  if (!answer?.ok) { console.error('Start the local stack with --data huy first.'); process.exit(1) }
  // Vite names the file it serves. A stack that was started from another folder tests another build.
  const served = record && /[fF]ileName\s*[=:]\s*"([^"]+)\/src\/frontend\/src\/App\.jsx"/.exec(await (await fetch('http://localhost:5173/src/App.jsx')).text())?.[1]
  if (served && path.relative(served, root)) { console.error(`The stack runs the code in ${served}, not in this folder. Nothing was run.`); process.exit(1) }
  if (batches.includes('HUY-1') && !(await fetch('http://localhost:8000/docs').catch(() => null))?.ok) { console.error('Start the AI service first, with the values that start.mjs prints.'); process.exit(1) }
}
for (const round of rounds) await Promise.all(round.map(run))

const actual = (row) => {
  const { tests, notes } = outcomes.get(row.case_id)
  const last = notes.filter(note => note.startsWith('ACTUAL ')).map(note => JSON.parse(note.slice(7))).at(-1)
  const failed = tests.find(test => test.state === 'failed')
  if (failed) return `Không đạt ở “${failed.title.replace(/ # .*$/, '')}”: ${notes.filter(note => !note.startsWith('ACTUAL')).slice(0, 8).join(' ').replace(/\s+/g, ' ').replaceAll('|', '\\|').slice(0, 400)}`
  if (!last) return 'Mọi phép kiểm của ca đều đạt với phản hồi định sẵn.'
  const sound = last.song ? `bài ${last.song} ${last.playing ? 'đang phát' : 'đang dừng'} ở giây ${last.second}` : 'chưa phát bài nào'
  return `Mọi phép kiểm của ca đều đạt. Cuối ca: trang ${last.url}, ${sound}, âm lượng ${last.volume}${last.muted ? ', đang tắt tiếng' : ''}, hàng chờ ${last.queue.length} bài.`
}
const status = (row) => {
  const { tests } = outcomes.get(row.case_id)
  if (tests.some(test => test.state === 'failed')) return 'Fail'
  const required = holds.get(row.file).split(`test('${row.case_id} `).length - 1
  if (tests.length < required || tests.some(test => test.state === 'skipped')) return 'Chưa chạy'
  return NEEDS_DEVICE[row.short] ? 'Chờ thiết bị' : 'Pass'
}
const counts = {}
for (const row of cases) {
  row.status = status(row)
  counts[row.status] = (counts[row.status] ?? 0) + 1
  if (row.status === 'Chưa chạy') console.log(`Chưa chạy    ${row.short}  thiếu hoặc bỏ qua phép kiểm bắt buộc`)
  else if (row.status !== 'Pass') console.log(`${row.status.padEnd(12)} ${row.short}  ${row.status === 'Chờ thiết bị' ? `phép kiểm đạt với ${NEEDS_DEVICE[row.short]} giả lập` : actual(row)}`)
}
console.log(`${batches.join(', ')}: ${cases.length} cases, ${Object.entries(counts).map(([name, n]) => `${name} ${n}`).join(', ')}, ${Math.round((Date.now() - started) / 1000)} s`)
if (processFailed || counts.Fail || counts['Chưa chạy']) process.exitCode = 1
if (!record) process.exit(process.exitCode ?? 0)

// ---- Run records ----------------------------------------------------------------------------------
if (edited() || git('diff', '--name-only', sha, '--', 'src')) { console.error(`src changed since ${sha} while the cases ran. Nothing was recorded.`); process.exit(1) }
const two = value => String(value).padStart(2, '0')
const day = `${two(started.getDate())}/${two(started.getMonth() + 1)}/${started.getFullYear()} ${two(started.getHours())}:${two(started.getMinutes())}`
const stamp = `${started.getFullYear()}-${two(started.getMonth() + 1)}-${two(started.getDate())}-${two(started.getHours())}${two(started.getMinutes())}`
const evidence = `docs/test/pa5/evidence/runs/${stamp}-${batches.join('-').toLowerCase()}.md`
const results = 'docs/test/pa5/results/huy.md'
let book = read(results)
const bugs = read('docs/test/pa5/bugs/huy.md')
const MODES = { Fixture: 'Fixture', Fallback: 'Fallback' }
const written = []
const pages = [`# ${batches.join(', ')} · Bằng chứng lượt chạy ${day}`, '', `Nguyễn Thanh Huy · Bản \`${sha}\` · Dữ liệu \`pa5-fixture-v1\` và \`data-huy.sql\` · Windows 11, Node ${process.version}, Chromium của Playwright không cửa sổ. Tạo bằng [pa5-run.mjs](../../../../../src/frontend/e2e/pa5-run.mjs).`, '']
for (const row of cases) {
  if (!['Pass', 'Fail'].includes(row.status)) continue
  const { tests, notes } = outcomes.get(row.case_id)
  const turn = (book.match(new RegExp(`PA5-RUN-${row.short}-\\d{2}\``, 'g')) ?? []).length + 1
  const id = `PA5-RUN-${row.short}-${two(turn)}`
  const mode = live(row) ? 'Dịch vụ thật' : MODES[row.planned_mode]
  const bug = row.status === 'Fail' ? [...bugs.matchAll(/^\| \[(\d{3}-\d{3})\]\(#(pa5-bug-[\d-]+)\) \| ([^|]*)\|.*$/gm)].find(match => match[3].includes(`[${row.short}]`)) : null
  pages.push(`<a id="${id.toLowerCase()}"></a>`, '', `## ${id} · ${row.status}`, '', `[${row.case_id}](../../cases/huy.md#${row.case_id.toLowerCase()}) · ${mode} · [${row.file}](../../../../../src/frontend/e2e/${row.file})`, '',
    ...tests.map(test => `- ${test.state === 'passed' ? 'Đạt' : test.state === 'skipped' ? 'Bỏ qua' : 'Không đạt'}: ${test.title}`), '', '```text', ...notes, '```', '')
  written.push([row, `| [${row.case_id}](../cases/huy.md#${row.case_id.toLowerCase()}) | \`${id}\` | ${day} | Nguyễn Thanh Huy | \`${sha}\` | \`pa5-fixture-v1\` + \`data-huy\` | ${mode} | ${row.status} | ${actual(row)} | [Log](../evidence/runs/${path.basename(evidence)}#${id.toLowerCase()}) | ${bug ? `[PA5-BUG-${bug[1]}](../bugs/huy.md#${bug[2]})` : ''} |`])
}
if (!written.length) { console.log('No completed cases to record.'); process.exit(process.exitCode ?? 0) }
if (existsSync(path.join(root, evidence))) { console.error(`${evidence} exists already.`); process.exit(1) }
const waiting = book.indexOf('## Ca chưa chạy hoặc bị chặn')
let done = book.slice(0, waiting).trimEnd()
let open = book.slice(waiting)
for (const [row, line] of written) {
  done += `\n${line}`
  open = open.split('\n').filter(text => !text.startsWith(`| [${row.case_id}]`)).join('\n')
}
book = `${done}\n\n${open}`
writeFileSync(path.join(root, evidence), pages.join('\n'))
writeFileSync(path.join(root, results), book)
console.log(`Wrote ${written.length} run records to ${results} and ${evidence}`)
