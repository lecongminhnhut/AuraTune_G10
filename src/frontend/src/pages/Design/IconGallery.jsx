import { useState } from 'react'
import { PageHeader } from '../../components/common/ui.jsx'
import AuraIcon from '../../components/icons/AuraIcon.jsx'
import AuraIconButton from '../../components/icons/AuraIconButton.jsx'
import AuraCategoryArt from '../../components/icons/AuraCategoryArt.jsx'
import { categoryScenes } from '../../components/icons/categoryScenes.jsx'
import { iconGroups } from '../../components/icons/glyphs.js'

const sizes = [16, 20, 24, 32]

function IconSpecimen({ name, label }) {
  const [pressed, setPressed] = useState(false)

  return (
    <article className="aura-icon-specimen" aria-label={label}>
      <header><h3>{label}</h3><code>{name}</code></header>
      <div className="aura-icon-samples" aria-label="Kích thước">
        {sizes.map(size => <div key={size} className="aura-icon-sample"><AuraIcon name={name} size={size} /><small>{size}px</small></div>)}
      </div>
      <div className="aura-icon-samples" aria-label="Trạng thái">
        <div className="aura-icon-sample"><AuraIcon name={name} /><small>Mặc định</small></div>
        <div className="aura-icon-sample"><AuraIcon name={name} state="hover" /><small>Hover</small></div>
        <div className="aura-icon-sample"><AuraIcon name={name} state="active" /><small>Active</small></div>
        <div className="aura-icon-sample"><AuraIconButton icon={name} label={`${label} bị vô hiệu hóa`} disabled /><small>Disabled</small></div>
        <div className="aura-icon-sample"><AuraIconButton icon={name} label={`Thử ${label}`} aria-pressed={pressed} onClick={() => setPressed(value => !value)} /><small>Focus</small></div>
      </div>
    </article>
  )
}

function CategorySpecimen({ category, label }) {
  const [pressed, setPressed] = useState(false)
  return (
    <button type="button" aria-pressed={pressed} aria-label={`Thử artwork ${label}`} onClick={() => setPressed(value => !value)}
      data-aura-tilt="category" className="aura-gallery-category">
      <AuraCategoryArt category={category} className="aura-gallery-category-art" />
      <span className="aura-gallery-category-label">
        <AuraCategoryArt category={category} className="aura-gallery-category-small" />
        <span><strong>{label}</strong><small>32px / 112px</small></span>
      </span>
    </button>
  )
}

export default function IconGallery() {
  return (
    <div className="aura-icon-gallery">
      <PageHeader title="Icon Gallery" description="Bộ biểu tượng AuraTune. Dùng Tab đến mẫu Focus và nhấn Enter để thử trạng thái Active." />
      <section className="aura-icon-gallery-section" aria-labelledby="icon-gallery-artwork">
        <h2 id="icon-gallery-artwork" data-cinematic-chapter>Thể loại và ngữ cảnh</h2>
        <div className="aura-gallery-categories" data-cinematic-stagger>
          {Object.entries(categoryScenes).map(([category, { label }]) => <CategorySpecimen key={category} category={category} label={label} />)}
        </div>
      </section>
      {Object.entries(iconGroups).map(([group, icons]) => (
        <section key={group} className="aura-icon-gallery-section" aria-label={group}>
          <h2 data-cinematic-chapter>{group}</h2>
          <div className="aura-gallery-glyphs">
            {Object.entries(icons).map(([name, { label }]) => <IconSpecimen key={name} name={name} label={label} />)}
          </div>
        </section>
      ))}
    </div>
  )
}
