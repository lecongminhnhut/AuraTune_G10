import { PanelLeftClose, PanelLeftOpen } from '../icons/index.jsx'

export default function SidebarToggle({ expanded, onToggle }) {
  const Icon = expanded ? PanelLeftClose : PanelLeftOpen
  const label = expanded ? 'Ẩn thanh điều hướng' : 'Hiện thanh điều hướng'
  return (
    <button type="button" aria-controls="desktop-sidebar" aria-expanded={expanded}
      onClick={onToggle} aria-label={label} title={label}
      className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-black/25 text-white/85 transition hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white lg:grid">
      <Icon size={19} aria-hidden="true" />
    </button>
  )
}
