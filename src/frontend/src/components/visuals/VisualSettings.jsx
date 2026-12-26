import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal } from '../icons/index.jsx'
import { useVisualPreferences, visualOptions } from './visualPreferences.js'
import { Link } from '../../utils/navigation.jsx'
import AuraIcon from '../icons/AuraIcon.jsx'

export function VisualSettings() {
  const { preference, reducedMotion, setPreference } = useVisualPreferences()
  return (
    <div>
      <label className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold text-zinc-100">
        Hiệu ứng
        <select value={preference} onChange={event => setPreference(event.target.value)} className="rounded-lg border border-white/15 bg-[#191626] px-3 py-2 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300">
          {Object.entries(visualOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {reducedMotion && preference !== 'off' && <p className="mt-2 text-xs leading-5 text-zinc-300">Đang dùng nền tĩnh theo cài đặt giảm chuyển động của thiết bị.</p>}
    </div>
  )
}

export function VisualSettingsButton() {
  const [open, setOpen] = useState(false)
  const container = useRef(null)
  const trigger = useRef(null)

  useEffect(() => {
    if (!open) return
    const outside = event => { if (!container.current?.contains(event.target)) setOpen(false) }
    const escape = event => {
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={container} className="relative">
      <button ref={trigger} type="button" onClick={() => setOpen(value => !value)} aria-label="Cài đặt hiệu ứng" title="Cài đặt hiệu ứng" aria-expanded={open} aria-controls={open ? 'visual-settings-panel' : undefined} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-violet-100 transition hover:border-violet-300/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
        <SlidersHorizontal size={17} aria-hidden="true" />
      </button>
      {open && (
        <div id="visual-settings-panel" className="absolute right-0 top-full z-40 mt-2 w-48 rounded-xl border border-violet-300/20 bg-[#151221] p-3.5 shadow-xl shadow-black/60">
          <VisualSettings />
          <Link to="/icon-gallery" onClick={() => setOpen(false)} className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs font-semibold text-violet-200 hover:text-white">
            Icon Gallery <AuraIcon name="arrowUpRight" size={15} />
          </Link>
        </div>
      )}
    </div>
  )
}
