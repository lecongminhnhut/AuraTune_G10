import { apiFetch } from './sessionApiClient.js';

/**
 * Retrieve personal listening history analysis for the authenticated user.
 * Connects to GET /api/v1/users/me/stats/listening-analysis?range=${range}
 * Uses the authenticated live API only.
 *
 * @param {'7' | '30' | 'all'} range
 * @param {object} [options]
 * @returns {Promise<import('../../types').ListeningAnalysisApiResponse>}
 */
export async function getListeningAnalysis(range = 'all', options = {}) {
  const query = new URLSearchParams({ range }).toString();
  const headers = options.token ? { Authorization: `Bearer ${options.token}` } : {};
  const res = await apiFetch(`/users/me/stats/listening-analysis?${query}`, { method: 'GET', headers });
  return res.json();
}

export default {
  getListeningAnalysis,
};
