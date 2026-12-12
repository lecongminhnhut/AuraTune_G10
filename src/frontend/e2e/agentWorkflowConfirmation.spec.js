import assert from 'node:assert/strict';
import test from 'node:test';
import { idFor, workflowApp } from './fixtures/agentWorkflowBrowser.js';

const preview = app => app.lastRun().getByLabel('Xem trước thay đổi');
const activeOccurrences = async app => (await app.persistedQueue()).queueOccurrences;

test('cleanup Cancel and Confirm preserve the first occurrence and active audio', async t => {
  const app = await workflowApp(t, { queue: ['A', 'B', 'A'] });
  const start = await app.media();
  const text = '$clean-queue bỏ bài trùng, giữ lần xuất hiện đầu tiên';
  await app.submit(text);
  await preview(app).getByRole('button', { name: 'Hủy' }).waitFor();
  assert.match(await preview(app).innerText(), /3\. A/);
  assert.deepEqual(await activeOccurrences(app), ['o0', 'o1', 'o2', 'o3']);
  assert.equal(await app.page.evaluate(() => document.activeElement.textContent), 'Hủy');
  await app.page.keyboard.press('n');
  await app.lastRun().getByText('Đã dừng các bước chưa chạy.').waitFor();
  assert.deepEqual(await activeOccurrences(app), ['o0', 'o1', 'o2', 'o3']);
  await app.submit(text);
  await preview(app).getByRole('button', { name: 'Xác nhận' }).click();
  await app.completed();
  assert.deepEqual(await activeOccurrences(app), ['o0', 'o1', 'o2']);
  assert.equal((await app.media()).src, start.src);
  assert.equal((await app.media()).paused, false);
});

test('clear queue requires consent and refreshes stale previews after manual edits', async t => {
  const app = await workflowApp(t, { queue: ['A', 'B'] });
  await app.submit('Xóa hàng chờ');
  await preview(app).getByRole('button', { name: 'Hủy' }).click();
  await app.lastRun().getByText('Đã dừng các bước chưa chạy.').waitFor();
  assert.deepEqual(await activeOccurrences(app), ['o0', 'o1', 'o2']);
  await app.submit('Xóa hàng chờ');
  await preview(app).getByRole('button', { name: 'Xác nhận' }).waitFor();
  await app.page.getByRole('button', { name: 'Đóng AI Host' }).click();
  await app.page.getByRole('button', { name: 'Danh sách chờ', exact: true }).filter({ visible: true }).click();
  await app.page.getByRole('button', { name: 'Xóa B khỏi danh sách chờ' }).click();
  await app.page.getByRole('button', { name: 'Đóng danh sách chờ' }).click();
  await app.page.getByRole('button', { name: 'Mở AuraTune AI Host', exact: true }).click();
  await preview(app).getByRole('button', { name: 'Xác nhận' }).click();
  await preview(app).getByText('Trước · 1. A', { exact: true }).waitFor();
  assert.deepEqual(await activeOccurrences(app), ['o0', 'o1']);
  await preview(app).getByRole('button', { name: 'Xác nhận' }).click();
  await app.completed();
  assert.deepEqual(await activeOccurrences(app), ['o0']);
  assert.match((await app.media()).src, new RegExp('/' + idFor('C') + '/stream$'));
  assert.equal((await app.media()).paused, false);
});
