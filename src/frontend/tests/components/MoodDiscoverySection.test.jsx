import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MoodDiscoverySection from '../../src/components/mood/MoodDiscoverySection.jsx';
import { AppStoreProvider } from '../../src/context/AppStore.jsx';
import { configureAuthContext } from '../../src/services/sessionApiClient.js';
import {
  getMoodContextRecommendations,
  clearMoodCache,
} from '../../src/services/moodRecommendationService.js';

describe('MoodDiscoverySection Integration & Cache Tests (T033, T034, T035)', () => {
  test('renders the mood chips and sign-in prompt for a guest', (t) => {
    const previousWindow = globalThis.window;
    globalThis.window = { location: { pathname: '/', search: '' } };
    t.after(() => { globalThis.window = previousWindow; });
    const html = renderToStaticMarkup(
      <AppStoreProvider>
        <MoodDiscoverySection initialTag="chill" />
      </AppStoreProvider>
    );
    assert.ok(html.includes('data-testid="mood-discovery-section"'));
    assert.ok(html.includes('Âm nhạc theo Tâm trạng &amp; Ngữ cảnh'));
    assert.ok(html.includes('Đăng nhập để nhận gợi ý theo tâm trạng và ngữ cảnh.'));
  });

  test('reuses a cached tag only for the same session (AF-01 / T033)', async (t) => {
    clearMoodCache();
    let identity = 'listener-a';
    configureAuthContext({ getSessionIdentity: () => identity });
    t.after(() => configureAuthContext());
    const result = { success: true, data: { tag: 'chill', items: [{ id: 'track-1' }] } };
    const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json(result));

    // First call (populates cache)
    const res1 = await getMoodContextRecommendations('chill');
    assert.deepEqual(res1, result);

    // Second call (hits 5-minute in-memory cache)
    const t1 = Date.now();
    const res2 = await getMoodContextRecommendations('chill');
    const cachedCallDuration = Date.now() - t1;

    assert.deepEqual(res2, res1);
    assert.equal(fetchMock.mock.callCount(), 1);
    assert.ok(
      cachedCallDuration < 50,
      `Cached call duration (${cachedCallDuration}ms) should be strictly under 50ms (AF-01)`
    );

    identity = 'listener-b';
    await getMoodContextRecommendations('chill');
    assert.equal(fetchMock.mock.callCount(), 2);
  });
});
