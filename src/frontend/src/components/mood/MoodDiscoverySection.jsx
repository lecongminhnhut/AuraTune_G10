import React, { useEffect, useState } from 'react';
import MoodChipBar from './MoodChipBar.jsx';
import MoodItemCard from './MoodItemCard.jsx';
import MoodEmptyState, { MoodSuggestions } from './MoodEmptyState.jsx';
import MoodDegradedBanner from './MoodDegradedBanner.jsx';
import { getMoodContextRecommendations, getMoodContextTags, isMockMode } from '../../services/moodRecommendationService.js';
import { MOCK_PRESET_TAGS } from '../../services/mock/mockMoodRecommendationService.js';
import { sessionIdentity } from '../../services/sessionApiClient.js';
import { useStore } from '../../context/AppStore.jsx';
import { LoginRequired } from '../common/ui.jsx';

export default function MoodDiscoverySection({ initialTag = 'chill' }) {
  const store = useStore();
  const [tags, setTags] = useState(MOCK_PRESET_TAGS);
  const [selectedTag, setSelectedTag] = useState(initialTag);
  const [result, setResult] = useState(null);
  const identity = sessionIdentity(store.state?.session) || (isMockMode() ? 'mock' : null);
  const canLoad = Boolean(identity);
  const requestKey = `${identity}:${selectedTag}`;
  const data = result?.key === requestKey ? result.data : null;

  useEffect(() => {
    if (!canLoad) return;
    let active = true;
    getMoodContextTags().then((response) => {
      if (active && response?.data?.tags?.length) setTags(response.data.tags);
    }).catch(() => {});
    return () => { active = false; };
  }, [identity, canLoad]);

  useEffect(() => {
    if (!canLoad) return;
    const controller = new AbortController();
    const showUnavailable = () => setResult({
      key: requestKey,
      data: {
        items: [],
        is_service_degraded: true,
        alternative_suggestions: MOCK_PRESET_TAGS.filter(({ id }) => id !== selectedTag).slice(0, 3).map(({ id }) => id),
      },
    });
    getMoodContextRecommendations(selectedTag, { limit: 5, signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        if (response.success) setResult({ key: requestKey, data: response.data });
        else showUnavailable();
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== 'AbortError') showUnavailable();
      });
    return () => controller.abort();
  }, [requestKey, selectedTag, canLoad]);

  const handleSelectTag = (tag) => {
    if (tag === selectedTag) return;
    setResult(null);
    setSelectedTag(tag);
  };

  return (
    <section
      data-testid="mood-discovery-section"
      className="my-8 rounded-3xl border border-white/[0.06] bg-gradient-to-b from-white/[0.03] to-transparent p-4 sm:p-6"
    >
      <MoodChipBar tags={tags} selectedTag={selectedTag} onSelectTag={handleSelectTag} />
      <div className="mt-5">
        {!canLoad ? (
          <LoginRequired description="Đăng nhập để nhận gợi ý theo tâm trạng và ngữ cảnh." />
        ) : !data ? (
          <div data-testid="mood-loading-skeletons" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((slot) => (
              <div key={slot} className="aspect-square animate-pulse rounded-2xl bg-white/[0.04]" />
            ))}
          </div>
        ) : (
          <>
            {data.is_service_degraded && (
              <MoodDegradedBanner fallbackShortcuts={data.fallback_shortcuts} />
            )}
            {data.items.length === 0 ? (
              <MoodEmptyState
                alternativeSuggestions={data.alternative_suggestions}
                onSelectAlternative={handleSelectTag}
              />
            ) : (
              <div data-testid="mood-cards-grid" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {data.items.map((item) => <MoodItemCard key={`${item.type}:${item.id}`} item={item} />)}
              </div>
            )}
            {data.is_service_degraded && data.items.length > 0 && (
              <MoodSuggestions suggestions={data.alternative_suggestions} onSelect={handleSelectTag} />
            )}
          </>
        )}
      </div>
    </section>
  );
}
