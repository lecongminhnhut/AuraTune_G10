import { getUserPreferenceSignals } from '../repositories/preferenceSignalRepository.js';
import { CATALOG_TYPES, loadCatalog } from '../repositories/catalogRepository.js';
import { hydrateCandidates } from './catalogHydrationService.js';
import { getRecommendations as fetchAiRecommendations } from '../clients/aiServiceClient.js';

const outageMessage = 'Hiển thị nội dung thịnh hành do hệ thống gợi ý đang bảo trì';

export async function getPersonalizedRecommendations(
  userId,
  { type = 'all', limit = 20, aiClient = fetchAiRecommendations, usePopularFallback = false, managedMediaReady = false } = {},
) {
  if (!userId) throw new Error('User ID is required for recommendations');

  const [signals, catalog] = await Promise.all([getUserPreferenceSignals(userId), loadCatalog(managedMediaReady)]);
  const requestedTypes = type === 'all' ? CATALOG_TYPES : [type];
  const { history_count, qualifying_plays_count, liked_song_ids, followed_artist_ids } = signals;
  const isColdStart = usePopularFallback || history_count === 0 ||
    (qualifying_plays_count < 3 && liked_song_ids.length === 0 && followed_artist_ids.length === 0);

  if (!isColdStart) {
    try {
      const response = await aiClient({
        userId,
        signals,
        requestedTypes,
        limit: Math.min(50, Math.max(limit * 2, 30)),
        catalog: {
          songs: [...catalog.song.values()].map(({ id, artist_id, genre, total_plays }) => ({
            id, artist_id, genre, total_plays,
          })),
          collections: requestedTypes.filter((kind) => kind !== 'song').flatMap((kind) =>
            [...catalog[kind].values()].map(({ id, artist_id, song_ids }) => ({
              id, type: kind, artist_id, song_ids,
            }))),
        },
      });

      const items = await hydrateCandidates(response.candidates, { catalog, types: requestedTypes, limit });
      if (items.length > 0) {
        return { userId, items, isFallback: false, fallbackReason: null, message: null };
      }
    } catch (error) {
      console.warn('Personalized recommendation inference failed:', error.message);
    }
  }

  const items = await hydrateCandidates(popularCandidates(catalog, type), {
    catalog, isFallback: true, limit,
  });
  return {
    userId,
    items,
    isFallback: true,
    fallbackReason: isColdStart ? 'COLD_START' : 'AI_SERVICE_UNAVAILABLE',
    message: isColdStart ? null : outageMessage,
  };
}

function popularCandidates(catalog, type) {
  const rank = (kind, popularity) => [...catalog[kind].values()]
    .sort((a, b) => popularity(b) - popularity(a))
    .map(({ id }) => ({ type: kind, id }));

  const collectionPopularity = (item) => (item.song_ids || [])
    .reduce((sum, id) => sum + (catalog.song.get(id)?.total_plays || 0), 0);

  if (type === 'all') {
    const songs = rank('song', (item) => item.total_plays || 0);
    const playlists = rank('playlist', collectionPopularity)
      .filter(({ id }) => catalog.playlist.get(id).is_official);
    return songs.flatMap((song, index) => playlists[index] ? [song, playlists[index]] : [song])
      .concat(playlists.slice(songs.length));
  }
  return rank(type, type === 'song' ? (item) => item.total_plays || 0 : collectionPopularity);
}

export default { getPersonalizedRecommendations };
