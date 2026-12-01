/**
 * Mood & Context Recommendation API Service (Feature 103)
 * Connects Frontend UI to `/api/v1/recommendations/mood-context`.
 * Includes 5-minute in-memory cache (AF-01).
 */

import { apiFetch, currentAuthIdentity } from './sessionApiClient.js';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const moodCache = new Map();

export function clearMoodCache() {
  moodCache.clear();
}

/**
 * Retrieve the 8 curated preset tags taxonomy
 */
export async function getMoodContextTags() {
  try {
    const res = await apiFetch('/recommendations/mood-context/tags', {
      method: 'GET',
    });
    if (res.status === 401) {
      return {
        success: false,
        message: 'Yêu cầu đăng nhập để nhận gợi ý theo tâm trạng',
        data: null,
        error: { code: 'UNAUTHORIZED' },
      };
    }
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn('Could not load mood tags:', err.message);
    throw err;
  }
}

/**
 * Retrieve recommendation stream for a mood/context tag
 * Supports client AbortController signal and in-memory cache (AF-01)
 */
export async function getMoodContextRecommendations(
  tag,
  { type = 'all', limit = 20, signal = null, bypassCache = false } = {}
) {
  const normTag = (tag || '').trim().toLowerCase();
  const identity = currentAuthIdentity();
  const cacheKey = identity ? `${identity}:${normTag}:${type}:${limit}` : null;
  if (signal?.aborted) throw new DOMException('Yêu cầu đã bị hủy', 'AbortError');

  // Check 5-minute in-memory cache for instant switching (< 50ms)
  if (!bypassCache && moodCache.has(cacheKey)) {
    const cached = moodCache.get(cacheKey);
    if (Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
    moodCache.delete(cacheKey);
  }

  try {
    const query = new URLSearchParams({ tag: normTag, type, limit: String(limit) });
    const res = await apiFetch(`/recommendations/mood-context?${query.toString()}`, {
      method: 'GET',
      signal,
    });

    if (res.status === 401) {
      return {
        success: false,
        message: 'Yêu cầu đăng nhập để nhận gợi ý theo tâm trạng',
        data: null,
        error: { code: 'UNAUTHORIZED' },
      };
    }

    const data = await res.json();
    if (signal?.aborted || currentAuthIdentity() !== identity) {
      throw new DOMException('Phiên làm việc đã thay đổi', 'AbortError');
    }
    if (cacheKey && data.success && !data.data?.is_service_degraded) {
      moodCache.set(cacheKey, { data, timestamp: Date.now() });
      if (moodCache.size > 64) moodCache.delete(moodCache.keys().next().value);
    }
    return data;
  } catch (err) {
    if (signal?.aborted || err.name === 'AbortError') {
      const abortError = new Error('Yêu cầu đã bị hủy');
      abortError.name = 'AbortError';
      throw abortError;
    }

    throw err;
  }
}

export default {
  getMoodContextTags,
  getMoodContextRecommendations,
  clearMoodCache,
};
