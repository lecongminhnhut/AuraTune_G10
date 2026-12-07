import { apiFetch } from './sessionApiClient.js';

/**
 * Retrieve personalized recommendations for the current authenticated user.
 * Connects to GET /api/v1/recommendations/personalized?type=${type}&limit=${limit}
 * Returns recommendations from the live API only.
 *
 * @param {object} [params]
 * @param {'all' | 'song' | 'album' | 'artist' | 'playlist'} [params.type='all']
 * @param {number} [params.limit=20]
 * @param {string} [params.token]
 * @returns {Promise<object>}
 */
export async function getPersonalizedRecommendations({
  type = 'all',
  limit = 20,
  token = null,
  signal,
} = {}) {
  const params = new URLSearchParams();
  if (type && type !== 'all') params.append('type', type);
  if (limit) params.append('limit', String(limit));

  const queryString = params.toString();
  const endpoint = `/recommendations/personalized${queryString ? `?${queryString}` : ''}`;

  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await apiFetch(endpoint, { method: 'GET', headers, signal });
  return res.json();
}

/**
 * Convenience method for requesting only recommended songs
 */
export async function getRecommendedSongs({ limit = 20, token = null } = {}) {
  return getPersonalizedRecommendations({ type: 'song', limit, token });
}

export default {
  getPersonalizedRecommendations,
  getRecommendedSongs,
};
