import { Sparkles } from '../icons/index.jsx'
import { hasCategoryArt } from '../icons/AuraCategoryArt.jsx'
import ExpandableChipList from '../common/ExpandableChipList.jsx'

const priority = ['chill', 'energetic', 'melancholy', 'focus', 'study_work', 'workout']

export default function MoodChipBar({ tags = [], selectedTag = 'chill', onSelectTag, disabled = false }) {
  const items = tags.map(({ id, label }) => ({ id, label, artwork: hasCategoryArt(id) ? id : undefined, icon: 'music' }))
  return (
    <div>
      <h2 className="mb-4 flex items-center gap-2.5 text-lg font-bold leading-tight tracking-tight text-white sm:text-2xl">
        <Sparkles size={19} className="shrink-0 text-violet-200" aria-hidden="true" />
        Âm nhạc theo Tâm trạng &amp; Ngữ cảnh
      </h2>
      {items.length > 0 && (
        <ExpandableChipList items={items} priority={priority} selected={selectedTag} disabled={disabled}
          label="Danh sách nhãn tâm trạng và ngữ cảnh" onSelect={onSelectTag} />
      )}
    </div>
  )
}
