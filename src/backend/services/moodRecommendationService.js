import {
  isValidMoodTag,
  getTagCategory,
  getAlternativeSuggestions,
  DEFAULT_FALLBACK_SHORTCUTS,
} from '../constants/moodTaxonomy.js';
import * as defaultAiClient from '../clients/aiServiceClient.js';
import { hydrateMoodCandidates } from './moodCatalogHydrationService.js';
import { loadMoodCatalog, getMoodCandidates } from '../repositories/moodCatalogRepository.js';

export async function getMoodRecommendationsService({
  tag,
  type = 'all',
  limit = 20,
  userId = null,
  managedMediaReady = false,
  aiClient = defaultAiClient,
} = {}) {
  const normalizedTag = (tag || '').trim().toLowerCase();
  if (!isValidMoodTag(normalizedTag)) {
    const error = new Error('Nhãn tâm trạng hoặc ngữ cảnh không hợp lệ');
    error.code = 'INVALID_MOOD_TAG';
    error.details = [
      'Tag must be one of: chill, energetic, melancholy, focus, study_work, workout, late_night, travel_commute',
    ];
    throw error;
  }

  const types = type === 'all' ? ['song', 'playlist'] : [type];
  const safeLimit = Math.max(1, Math.min(50, parseInt(limit, 10) || 20));
  let catalog = null;
  let localMatches = [];
  let ranked = [];
  let isServiceDegraded = false;

  try {
    catalog = await loadMoodCatalog(managedMediaReady);
    localMatches = getMoodCandidates(catalog, normalizedTag, types);
    const response = await aiClient.getMoodRecommendations({
      tag: normalizedTag, type, limit: safeLimit, userId, matches: localMatches,
    });
    if (!Array.isArray(response?.candidates)) throw new Error('Malformed mood recommendation response');
    const matchingKeys = new Set(localMatches.map(({ type, id }) => `${type}:${id}`));
    ranked = response.candidates.filter((candidate) => matchingKeys.has(`${candidate?.type}:${candidate?.id}`));
  } catch (error) {
    isServiceDegraded = true;
    ranked = localMatches;
    console.warn('Mood recommendations unavailable:', error.message);
  }

  const items = catalog ? await hydrateMoodCandidates(ranked, {
    catalog, types, limit: safeLimit, tag: normalizedTag, isServiceDegraded,
  }) : [];

  return {
    tag: normalizedTag,
    tag_category: getTagCategory(normalizedTag),
    is_service_degraded: isServiceDegraded,
    total_items: items.length,
    items,
    alternative_suggestions: items.length === 0 || isServiceDegraded ? getAlternativeSuggestions(normalizedTag) : [],
    fallback_shortcuts: isServiceDegraded ? [...DEFAULT_FALLBACK_SHORTCUTS] : [],
    generated_at: new Date().toISOString(),
  };
}

export default { getMoodRecommendationsService };
