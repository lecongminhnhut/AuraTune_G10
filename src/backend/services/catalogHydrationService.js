import { CATALOG_TYPES, isAvailable, loadCatalog } from '../repositories/catalogRepository.js';

/**
 * Catalog Hydration Service (Feature 102 - FR-008, FR-015)
 * Hydrates candidate IDs with full catalog metadata and filters out
 * any inactive, deleted, or nonexistent entities.
 */

export async function hydrateCandidate(candidate, options = {}) {
  const [item] = await hydrateCandidates([candidate], options);
  return item ?? null;
}

function formatCandidate(type, entity, { isFallback }) {
  let badge = 'Gợi ý';
  if (isFallback) {
    if (type === 'song') {
      badge = 'Phổ biến';
    } else if (type === 'playlist') {
      badge = 'Thịnh hành';
    } else {
      badge = 'Phổ biến';
    }
  }

  const title = entity.title || entity.name || 'Không có tiêu đề';
  const subtitle =
    entity.subtitle ||
    entity.artist ||
    (type === 'artist' ? entity.bio || 'Nghệ sĩ' : '') ||
    (type === 'playlist' ? (entity.is_official ? 'AuraTune Official' : 'Tuyển tập') : '') ||
    '';

  const imageUrl = entity.image_url || entity.cover || null;
  const targetId = String(entity.id);

  let extra = {};
  if (type === 'song') {
    extra = {
      duration: entity.duration || 0,
      audio_url: entity.audio_url || `/api/v1/songs/${targetId}/stream`,
      artist_id: entity.artist_id || null,
      album_id: entity.album_id || null,
    };
  } else if (type === 'playlist') {
    extra = {
      track_count: entity.track_count || 0,
      is_official: Boolean(entity.is_official),
    };
  } else if (type === 'artist') {
    extra = {
      follower_count: entity.follower_count || 0,
    };
  } else if (type === 'album') {
    extra = {
      artist_id: entity.artist_id || null,
      track_count: entity.track_count || 0,
      release_year: entity.release_year || null,
    };
  }

  return {
    id: targetId,
    type,
    title,
    subtitle,
    image_url: imageUrl,
    badge,
    target_id: targetId,
    extra,
  };
}

/**
 * Hydrate an array of candidates, filtering missing/inactive and deduplicating by type:id
 */
export async function hydrateCandidates(candidates, {
  catalog, types = CATALOG_TYPES, limit = Infinity, isFallback = false, format = formatCandidate,
} = {}) {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];
  const entities = catalog ?? await loadCatalog();
  const hydratedList = [];
  const seen = new Set();

  for (const candidate of candidates) {
    if (!candidate?.id || !types.includes(candidate.type)) continue;
    const { type, id } = candidate;
    const key = `${type}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const entity = entities[type]?.get(String(id));
    if (!isAvailable(entity)) continue;
    hydratedList.push(format(type, entity, { isFallback }));
    if (hydratedList.length >= limit) break;
  }

  return hydratedList;
}

export default {
  hydrateCandidate,
  hydrateCandidates,
};
