import { AlertTriangle, RotateCw } from '../icons/index.jsx'

// Group 020: loading, error and empty states shared by the Home sections and the Charts page.

const gridClass = 'mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

export function SectionSkeleton({ variant = 'cards', count = 5, label = 'Đang tải' }) {
  if (variant === 'rows') {
    return (
      <div className="mt-4 space-y-1 rounded-xl bg-white/[0.025] p-1 sm:p-2" role="status" aria-label={label} aria-busy="true">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="flex h-14 animate-pulse items-center gap-3 rounded-lg px-3">
            <div className="h-10 w-10 shrink-0 rounded bg-white/[0.06]" />
            <div className="min-w-0 flex-1 space-y-2"><div className="h-3 w-1/3 rounded bg-white/[0.06]" /><div className="h-2.5 w-1/5 rounded bg-white/[0.04]" /></div>
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className={gridClass} role="status" aria-label={label} aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="animate-pulse rounded-xl bg-white/[0.035] p-3.5">
          <div className={`aspect-square w-full bg-white/[0.06] ${variant === 'avatars' ? 'rounded-full' : 'rounded-lg'}`} />
          <div className="mx-auto mt-4 h-3.5 w-3/4 rounded bg-white/[0.06]" />
          <div className="mx-auto mt-2 h-3 w-1/2 rounded bg-white/[0.04]" />
        </div>
      ))}
    </div>
  )
}

export function SectionError({ message = 'Không tải được nội dung này.', onRetry }) {
  return (
    <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300/20 bg-red-300/[0.06] px-4 py-3">
      <p className="flex min-w-0 items-center gap-2 text-sm text-red-100"><AlertTriangle size={16} aria-hidden="true" className="shrink-0" />{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <RotateCw size={13} aria-hidden="true" /> Thử lại
        </button>
      )}
    </div>
  )
}

export function SectionEmpty({ children }) {
  return <p className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-6 text-center text-sm text-zinc-400">{children}</p>
}
