// PA5-13 catalogue check: use case model = specification files = case-index.csv = test-plan.md.
// Run from any folder: node docs/test/pa5/evidence/pa5-13/pa5-13-check-catalog.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const count = (rows, key) => rows.reduce((total, row) => ({ ...total, [row[key]]: (total[row[key]] ?? 0) + 1 }), {});
const same = (left, right, label) => {
  assert.deepEqual([...left].sort(), [...right].sort(), label);
  console.log(`ok  ${label}: ${left.length}`);
};

// Team Contract section 1 and the reviewers of PA5-14 to PA5-18.
const OWNERS = {
  'Nguyễn Thanh Huy': [['020', '040', '050'], 'Mai Đăng Khoa', 220],
  'Mai Đăng Khoa': [['010', '060', '070'], 'Nguyễn Thanh Huy', 320],
  'Nguyễn Khánh Đăng': [['030', '080'], 'Nguyễn Thanh Huy', 70],
  'Thái Hoàng': [['090', '110'], 'Nguyễn Khánh Đăng', 160],
  'Lê Công Minh Nhựt': [['100', '120'], 'Nguyễn Thanh Huy', 70],
};
const WINDOWS = { 1: ['2026-12-30', '2027-01-02'], 2: ['2027-01-03', '2027-01-05'] };
const MODES = ['Live service', 'Live provider', 'Live Gemini', 'Fixture', 'Fallback', 'Decision pending'];

const [header, ...lines] = read('docs/test/pa5/case-index.csv').trim().split('\n').map((line) => line.split(','));
const cases = lines.map((cells) => {
  assert.equal(cells.length, header.length, cells[0]);
  return Object.fromEntries(header.map((name, index) => [name, cells[index]]));
});

const model = read('docs/requirements/use-case-model.md');
const catalogue = model.slice(model.indexOf('## 7. Consolidated use-case catalog'), model.indexOf('## 8. '));
const names = new Map([...catalogue.matchAll(/^\| (UC-\d{3}-\d{3}) \| ([^|]+) \|/gm)].map((match) => [match[1], match[2].trim()]));
const base = 'docs/requirements/use-cases';
const files = new Map(readdirSync(new URL(base, root), { withFileTypes: true }).filter((entry) => entry.isDirectory())
  .flatMap((entry) => readdirSync(new URL(`${base}/${entry.name}`, root))
    .filter((name) => /^UC-\d{3}-\d{3}.*\.md$/.test(name))
    .map((name) => [name.slice(0, 10), `${base}/${entry.name}/${name}`])));
const ucs = [...new Set(cases.map((row) => row.uc_id))];

same([...names.keys()], [...files.keys()], 'use cases in the model and specification files');
same(ucs, [...files.keys()], 'use cases in the index and specification files');
assert.equal(ucs.length, 84);
assert.equal(new Set(cases.map((row) => row.case_id)).size, 840);
console.log(`ok  unique case IDs: ${cases.length}`);

for (const uc of ucs) {
  const rows = cases.filter((row) => row.uc_id === uc);
  assert.deepEqual(rows.map((row) => row.case_id),
    Array.from({ length: 10 }, (_, index) => `PA5-TC-${uc.slice(3)}-${String(index + 1).padStart(2, '0')}`));
  for (const key of ['group_id', 'feature_id', 'wave', 'batch', 'run_by', 'owner', 'reviewer', 'source']) {
    assert.equal(new Set(rows.map((row) => row[key])).size, 1, `${uc} ${key}`);
  }
  const [row] = rows;
  const [groups, reviewer] = OWNERS[row.owner];
  assert.equal(row.group_id, uc.slice(3, 6));
  assert.ok(groups.includes(row.group_id), `${uc} owner`);
  assert.equal(row.reviewer, reviewer, `${uc} reviewer`);
  assert.equal(row.source, files.get(uc), `${uc} source`);
  assert.ok(row.run_by >= WINDOWS[row.wave][0] && row.run_by <= WINDOWS[row.wave][1], `${uc} run_by`);
}
console.log('ok  ten IDs per use case, owner, reviewer, source and run date');
for (const [owner, [, , total]] of Object.entries(OWNERS)) assert.equal(cases.filter((row) => row.owner === owner).length, total);
assert.deepEqual(count(cases, 'wave'), { 1: 440, 2: 400 });
assert.deepEqual(Object.keys(count(cases, 'planned_mode')).sort(), [...MODES].sort());
console.log(`ok  waves ${JSON.stringify(count(cases, 'wave'))}, features ${new Set(cases.map((row) => row.feature_id)).size}`);
console.log(`ok  modes ${JSON.stringify(count(cases, 'planned_mode'))}`);

// The owner, mode, schedule and appendix tables in the plan must repeat the index.
const plan = read('docs/test/pa5/test-plan.md');
assert.equal([...plan.matchAll(/^\| \[UC-/gm)].length, 84, 'one appendix row per use case');
for (const [owner, [, reviewer, total]] of Object.entries(OWNERS)) {
  const rows = cases.filter((row) => row.owner === owner);
  const wave = (number) => rows.filter((row) => row.wave === number).length;
  assert.match(plan, new RegExp(`^\\| ${owner} \\| [^|]+ \\| ${rows.length / 10} \\| ${wave('1')} \\| ${wave('2')} \\| ${total} \\| ${reviewer} \\|`, 'm'), `${owner} in the owner table`);
}
// "040-001 to 004, 006, 007" -> UC-040-001, UC-040-002, ...
const expand = (text) => {
  let group;
  return text.split(', ').flatMap((part) => {
    const [first, last] = part.split(' to ').map((code) => {
      if (code.includes('-')) group = code.slice(0, 3);
      return Number(code.slice(-3));
    });
    return Array.from({ length: (last ?? first) - first + 1 }, (_, index) => `UC-${group}-${String(first + index).padStart(3, '0')}`);
  });
};
const waveTables = { 1: plan.slice(plan.indexOf('**Wave 1**'), plan.indexOf('**Wave 2.**')), 2: plan.slice(plan.indexOf('**Wave 2.**'), plan.indexOf('**SC-001.**')) };
const batches = [...new Set(cases.map((row) => row.batch))];
assert.equal([...plan.matchAll(/^\| (?:HUY|KHOA|DANG|HOANG|NHUT)-\d \|/gm)].length, batches.length, 'one schedule row per batch');
for (const uc of ucs) {
  const row = cases.find((item) => item.uc_id === uc);
  const link = files.get(uc).replace('docs/', '../../');
  assert.ok(plan.includes(`| [${uc}](${link}) · ${names.get(uc)} | ${row.feature_id} | ${row.batch} | ${row.owner} |`), `${uc} in the appendix`);
}
for (const batch of batches) {
  const rows = cases.filter((row) => row.batch === batch);
  assert.equal(new Set(rows.map((row) => `${row.wave} ${row.run_by}`)).size, 1, `${batch} has one wave and one run date`);
  const cell = waveTables[rows[0].wave].match(new RegExp(`^\\| ${batch} \\|([^\\n]*)\\|$`, 'm'))?.[1].split('|').map((text) => text.trim());
  assert.ok(cell, `${batch} in the schedule`);
  assert.deepEqual(expand(cell[0]), [...new Set(rows.map((row) => row.uc_id))].sort(), `${batch} use cases`);
  const mode = count(rows, 'planned_mode');
  const live = MODES.slice(0, 3).reduce((total, name) => total + (mode[name] ?? 0), 0);
  assert.deepEqual(cell.slice(1, 5).map(Number), [rows.length, live, (mode.Fixture ?? 0) + (mode.Fallback ?? 0), mode['Decision pending'] ?? 0], `${batch} counts`);
  const [year, month, day] = rows[0].run_by.split('-').map(Number);
  assert.equal(cell.at(-1), `${day} ${month === 1 ? 'Jan' : 'Dec'}`, `${batch} run date ${year}`);
}
for (const mode of MODES) {
  const rows = cases.filter((row) => row.planned_mode === mode);
  const wave = (number) => rows.filter((row) => row.wave === number).length;
  assert.ok(plan.includes(`| ${mode} | ${wave('1')} | ${wave('2')} | ${rows.length} |`), `${mode} counts in the plan`);
}
console.log('ok  test-plan.md owner, mode, schedule and appendix tables match the index');

// Case sets that exist must cover their owner's IDs with the planned mode. Each owner writes one table row per
// case, or one record per case as in the template, in Vietnamese or English.
const caseRows = (text) => {
  const rows = [...text.matchAll(/^\| (?:<a id="[^"]+"><\/a>)?`(PA5-TC-[\d-]+)` \| ([^|]+) \|/gm)].map(([, id, mode]) => [id, mode]);
  const records = text.split(/^\| (?:Mã ca|Case ID) \| /m).slice(1).map((record) => [record.match(/^`(PA5-TC-[\d-]+)`/)?.[1],
    record.match(/^\| (?:Chế độ|Wave \/ planned mode) \| (?:\d \/ )?([^|]+) \|/m)?.[1] ?? '']);
  return [...rows, ...records.filter(([id]) => id)];
};
// The first match counts. "Dịch vụ thật" alone does not say which live service, so it fits all three.
const LABELS = [[/^Gemini thật/, ['Live Gemini']], [/^Dịch vụ ngoài thật|nhà cung cấp thật/, ['Live provider']],
  [/^Dịch vụ thật/, ['Live service', 'Live provider', 'Live Gemini']], [/^Fixture/, ['Fixture']], [/^Fallback/, ['Fallback']],
  [/^Awaiting approval|^Decision pending|^Chờ chốt/, ['Decision pending']]];
for (const [file, owner] of [['huy', 'Nguyễn Thanh Huy'], ['khoa', 'Mai Đăng Khoa'], ['dang', 'Nguyễn Khánh Đăng'], ['hoang', 'Thái Hoàng'], ['nhut', 'Lê Công Minh Nhựt']]) {
  const path = `docs/test/pa5/cases/${file}.md`;
  if (!existsSync(fileURLToPath(new URL(path, root)))) { console.log(`--  ${path} is not in this build yet`); continue; }
  const rows = caseRows(read(path));
  const own = cases.filter((row) => row.owner === owner);
  same(rows.map(([id]) => id), own.map((row) => row.case_id), `${path} against the index`);
  for (const [id, mode] of rows) {
    const planned = own.find((row) => row.case_id === id).planned_mode;
    const [, modes = []] = LABELS.find(([label]) => label.test(mode.trim())) ?? [];
    assert.ok(modes.includes(planned), `${id}: "${mode}" in the case set, "${planned}" in the index`);
  }
}
console.log('All catalogue checks passed.');
