import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown } from '../icons/index.jsx'
import AuraIcon from '../icons/AuraIcon.jsx'
import AuraCategoryArt from '../icons/AuraCategoryArt.jsx'
import { Link } from '../../utils/navigation.jsx'

const DEFAULT_LIMITS = [3, 4, 6]
const EMPTY_PRIORITY = []
const getSize = (width) => width < 520 ? 0 : width < 900 ? 1 : 2
const useMeasureEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

function useAvailableWidth(ref) {
  const [size, setSize] = useState(0)
  useMeasureEffect(() => {
    const element = ref.current
    const update = () => setSize(getSize(element.clientWidth))
    update()
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(update)
      observer.observe(element)
      return () => observer.disconnect()
    }
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [ref])
  return size
}

// Selection belongs to the caller. Revealing options has no effect on data loading or routing.
export default function ExpandableChipList({ items, selected, onSelect, label, optionRole, limits = DEFAULT_LIMITS, priority = EMPTY_PRIORITY, className = '', disabled = false }) {
  const id = useId()
  const ref = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const count = limits[useAvailableWidth(ref)]
  const ordered = useMemo(() => {
    if (!priority.length) return items
    const order = new Map(priority.map((value, index) => [value, index]))
    return [...items].sort((a, b) => (order.get(a.id) ?? priority.length) - (order.get(b.id) ?? priority.length))
  }, [items, priority])
  const hasMore = ordered.slice(count).some(item => item.id !== selected)
  const showToggle = ordered.length > count && (expanded || hasMore)
  const listRole = optionRole === 'tab' ? 'tablist' : optionRole === 'radio' ? 'radiogroup' : undefined

  function moveFocus(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const options = [...event.currentTarget.querySelectorAll('[data-chip-option]:not(:disabled)')]
    const current = options.indexOf(event.target.closest('[data-chip-option]'))
    if (current < 0) return
    const step = event.key === 'ArrowLeft' ? -1 : 1
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (current + step + options.length) % options.length
    event.preventDefault()
    options[next].focus()
    if (optionRole === 'radio') options[next].click()
  }

  return (
    <div ref={ref} className={`aura-chip-group ${className}`} data-expandable-chip-list role={listRole ? undefined : 'group'} aria-label={listRole ? undefined : label}>
      <div id={id} className="aura-chip-list" role={listRole} aria-label={listRole ? label : undefined} onKeyDown={moveFocus}>
        {ordered.map(({ id: value, label: name, icon, artwork, href, disabled: unavailable }, index) => {
          const active = value === selected
          if (!expanded && index >= count && !active) return null
          const content = <>
            {artwork ? <span className="aura-chip-art"><AuraCategoryArt category={artwork} /></span> : icon && <AuraIcon name={icon} size={16} />}
            <span>{name}</span>
          </>
          const props = {
            className: 'aura-filter-chip',
            'data-aura-tilt': artwork ? 'category' : undefined,
            'data-chip-option': '',
            'data-selected': active || undefined,
            'data-chip-revealed': expanded && index >= count && !active ? '' : undefined,
          }
          return href ? (
            <Link key={value} to={href} aria-current={active ? 'page' : undefined} {...props}>{content}</Link>
          ) : (
            <button key={value} type="button" role={optionRole} disabled={disabled || unavailable}
              aria-selected={optionRole === 'tab' ? active : undefined} aria-checked={optionRole === 'radio' ? active : undefined}
              aria-pressed={!optionRole && selected !== undefined ? active : undefined} onClick={() => onSelect?.(value)} {...props}>
              {content}
            </button>
          )
        })}
      </div>
      {showToggle && (
        <button type="button" className="aura-chip-toggle" aria-controls={id} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
          {expanded ? 'Thu gọn' : 'Xem thêm'}
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
