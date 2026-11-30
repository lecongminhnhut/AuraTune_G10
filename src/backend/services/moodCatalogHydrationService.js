import { hydrateCandidates } from './catalogHydrationService.js';
import { getTagMetadata } from '../constants/moodTaxonomy.js';

export function hydrateMoodCandidates(candidates, { tag, isServiceDegraded, ...options }) {
  const label = getTagMetadata(tag)?.label.split('/')[0].trim();
  return hydrateCandidates(candidates, {
    ...options,
    format(type, entity) {
      const isSong = type === 'song';
      const id = String(entity.id);
      const subtitle = entity.subtitle || entity.artist ||
        (isSong ? 'AuraTune Artist' : entity.is_official ? 'AuraTune Curators' : 'Tuyển tập');
      const badge = isServiceDegraded
        ? (isSong ? 'Phổ biến' : 'Thịnh hành')
        : (isSong ? label : `${label} Playlist`);
      return {
        id, type, title: entity.title, subtitle,
        image_url: entity.image_url || entity.cover || null,
        badge, target_id: id,
        extra: isSong ? {
          duration: entity.duration || 0,
          audio_url: entity.audio_url || `/api/v1/songs/${id}/stream`,
          artist_id: entity.artist_id || 'unknown-artist',
        } : {
          track_count: entity.track_count || 0,
          is_official: Boolean(entity.is_official),
        },
      };
    },
  });
}
