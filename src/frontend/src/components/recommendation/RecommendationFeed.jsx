import React, { useEffect, useState } from 'react';
import { useStore } from '../../context/AppStore.jsx';
import { getPersonalizedRecommendations } from '../../services/recommendationService.js';
import { sessionIdentity } from '../../services/sessionApiClient.js';
import RecommendedItemCard from './RecommendedItemCard.jsx';
import FallbackNoticeBanner from './FallbackNoticeBanner.jsx';
import { recommendationSongItem } from '../../utils/cardPlayback.js';

const gridClass = 'recommendation-grid';

export default function RecommendationFeed({
  type = 'all',
  limit = 5,
  className = '',
  onPlaySong,
  fallbackTracks,
  onUnavailableChange,
}) {
  const store = useStore();
  const userId = store.currentUser?.id;
  const identity = sessionIdentity(store.state?.session);
  const canLoad = Boolean(identity);
  const history = store.library?.history || [];
  const hasHistory = history.length > 0;
  const key = `${identity || userId}:${type}:${limit}:${hasHistory}`;
  const [result, setResult] = useState(null);
  const data = result?.key === key ? result.data : null;

  useEffect(() => {
    if (!canLoad) return;
    const controller = new AbortController();
    const save = (data) => {
      if (!controller.signal.aborted) setResult({ key, data });
    };
    getPersonalizedRecommendations({
      type, limit, signal: controller.signal,
    }).then((response) => save(response.success ? response.data : { unavailable: true }))
      .catch(() => save({ unavailable: true }));
    return () => controller.abort();
  // Refresh on remount, account changes and when history becomes empty.
  }, [canLoad, key, type, limit, userId]);

  // 022-FR-007: popular content replaces the suggestions, with a short notice, both when the AI
  // service is down (the API says so) and when the API itself does not answer.
  const unavailable = Boolean(data && (data.unavailable || data.fallback_reason === 'AI_SERVICE_UNAVAILABLE'));
  useEffect(() => { onUnavailableChange?.(unavailable); }, [onUnavailableChange, unavailable]);

  const loading = canLoad && !data;
  const items = data?.items ?? ((type === 'all' || type === 'song')
    ? (fallbackTracks ?? store.publicTracks ?? []).slice(0, limit).map(recommendationSongItem) : []);

  if (loading) {
    return (
      <div className={`${gridClass} ${className}`} data-testid="recommendation-feed-loading">
        {Array.from({ length: limit }).map((_, idx) => (
          <div
            key={idx}
            className="h-56 animate-pulse rounded-xl bg-white/[0.04] p-3.5"
          >
            <div className="aspect-square w-full rounded-lg bg-white/[0.06]" />
            <div className="mt-3 h-4 w-3/4 rounded bg-white/[0.06]" />
            <div className="mt-2 h-3 w-1/2 rounded bg-white/[0.04]" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`recommendation-feed-container ${className}`} data-testid="recommendation-feed">
      {unavailable && <FallbackNoticeBanner message={data.message} />}
      {items.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-8 text-center text-sm text-zinc-400">
          Chưa có nội dung gợi ý phù hợp. Hãy khám phá thêm bài hát yêu thích của bạn!
        </div>
      ) : (
        <div data-cinematic-stagger className={gridClass}>
          {items.map((item) => (
            <RecommendedItemCard
              key={`${item.type}-${item.id}`}
              item={item}
              onPlaySong={onPlaySong}
            />
          ))}
        </div>
      )}
    </div>
  );
}
