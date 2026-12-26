import React from 'react';
import { Music, Sparkles } from '../icons/index.jsx';
import { hasCategoryArt } from '../icons/AuraCategoryArt.jsx';
import ExpandableChipList from '../common/ExpandableChipList.jsx';

export default function MoodEmptyState({
  alternativeSuggestions = [],
  onSelectAlternative,
  tags,
}) {
  return (
    <div
      data-testid="mood-empty-state"
      className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.02] px-6 py-12 text-center"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.05] text-zinc-400">
        <Music size={26} aria-hidden="true" />
      </div>

      <h3 className="mt-4 text-base font-semibold text-zinc-100 sm:text-lg">
        Hiện chưa có bài hát phù hợp với tâm trạng này
      </h3>
      <p className="mt-1.5 max-w-md text-xs text-zinc-400 sm:text-sm">
        Thử một chủ đề khác để tìm nhạc phù hợp.
      </p>

      <MoodSuggestions suggestions={alternativeSuggestions} onSelect={onSelectAlternative} tags={tags} />
    </div>
  );
}

export function MoodSuggestions({ suggestions = [], onSelect, tags = [] }) {
  if (suggestions.length === 0) return null;
  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
        <Sparkles size={14} aria-hidden="true" /> Chủ đề tương tự
      </span>
      <ExpandableChipList className="self-stretch" label="Chủ đề tương tự" onSelect={onSelect}
        items={suggestions.map(id => ({ id, label: tags.find(tag => tag.id === id)?.label ?? `#${id}`, artwork: hasCategoryArt(id) ? id : undefined }))} />
    </div>
  );
}
