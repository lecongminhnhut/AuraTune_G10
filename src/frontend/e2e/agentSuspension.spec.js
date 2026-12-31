import assert from 'node:assert/strict';
import test from 'node:test';
import { workflowApp } from './fixtures/agentWorkflowBrowser.js';

test('FR-009 suspends v2 input and preserves the draft and playback until recovery', { timeout: 60000 }, async t => {
  const app = await workflowApp(t, {
    async beforeLoad(page) {
      // Expose the existing store setter only in this browser context.
      await page.route('**/src/context/AppStore.jsx*', async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace('const setAiAvailable =', 'const setAiAvailable = window.setAvailability =');
        await route.fulfill({ response, body });
      });
    },
  });
  const { page, composer } = app;
  const before = await app.media();
  const send = page.getByRole('button', { name: 'Gửi', exact: true });
  await composer.fill('xem hàng chờ');
  await page.evaluate(() => window.setAvailability(false));
  await page.getByText('● tạm ngưng', { exact: true }).waitFor();
  assert.deepEqual([await composer.isDisabled(), await send.isDisabled()], [true, true]);
  await page.locator('form:has(textarea)').evaluate(form => form.requestSubmit());
  assert.equal(await composer.inputValue(), 'xem hàng chờ');
  await page.waitForFunction(time => window.workflowAudio.at(-1).currentTime > time, before.time);
  assert.equal((await app.media()).src, before.src);
  await page.evaluate(() => window.setAvailability(true));
  await page.getByText('● tạm ngưng', { exact: true }).waitFor({ state: 'hidden' });
  assert.equal(await composer.inputValue(), 'xem hàng chờ');
  assert.equal(await composer.isEnabled(), true);
  await send.click();
  await page.waitForFunction(() => document.querySelector('textarea').value === '');
});
