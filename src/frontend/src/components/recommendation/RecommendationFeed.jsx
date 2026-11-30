import React, { useEffect, useState } from 'react';
import { useStore } from '../../context/AppStore.jsx';
import { getPersonalizedRecommendations, isMockMode } from '../../services/recommendationService.js';
import { sessionIdentity } from '../../services/sessionApiClient.js';
import RecommendedItemCard from './RecommendedItemCard.jsx';
import FallbackNoticeBanner from './FallbackNoticeBanner.jsx';

const gridClass = 'grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';

export default function RecommendationFeed({
  type = 'all',
  limit = 5,
  className = '',
  onPlaySong,
}) {
  const store = useStore();
  const userId = store.currentUser?.id;
  const identity = sessionIdentity(store.state?.session);
  const canLoad = Boolean(identity || (isMockMode() && userId));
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
      type, limit, signal: controller.signal, options: { userId, history },
    }).then((response) => save(response.success ? response.data : {}))
      .catch(() => save({}));
    return () => controller.abort();
  // Refresh on remount, account changes and when history becomes empty.
  }, [canLoad, key, type, limit, userId]);

  const loading = canLoad && !data;
  const items = data?.items ?? ((type === 'all' || type === 'song') ? (store.publicTracks || []).slice(0, limit)
    .map((track) => ({
      id: track.id, target_id: track.id, type: 'song', title: track.title, subtitle: track.artist,
      image_url: track.coverUrl || null, badge: 'Phổ biến',
      extra: { artist_id: track.artistId, album_id: track.albumId, duration: track.duration, audio_url: track.audioUrl, cover: track.cover },
    })) : []);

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
      {data?.fallback_reason === 'AI_SERVICE_UNAVAILABLE' && <FallbackNoticeBanner message={data.message} />}
      {items.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-8 text-center text-sm text-zinc-400">
          Chưa có nội dung gợi ý phù hợp. Hãy khám phá thêm bài hát yêu thích của bạn!
        </div>
      ) : (
        <div className={gridClass}>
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
