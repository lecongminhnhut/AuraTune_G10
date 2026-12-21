import { useState } from 'react'
import ArtworkFallback from './ArtworkFallback.jsx'
import { artworkDesign, artworkUrl } from './artworkDesign.js'

function CoverCollage({ covers, fallback, loading }) {
  const [failed, setFailed] = useState([])
  const visible = covers.filter(source => !failed.includes(source)).slice(0, 4)

  if (!visible.length) return fallback

  return (
    <div className="artwork-mosaic" data-artwork-composition="collage" data-artwork-tiles={visible.length} aria-hidden="true">
      {visible.map(source => (
        <img
          key={source}
          src={source}
          alt=""
          loading={loading}
          decoding="async"
          draggable={false}
          onError={() => setFailed(current => [...current, source])}
        />
      ))}
    </div>
  )
}

function ArtworkSurface({ src, srcSet, sizes, kind, design, title, alt, fallbackLabel, companionCovers, showLabel, loading, className, accent, referrerPolicy }) {
  const [state, setState] = useState(src ? 'loading' : 'fallback')
  const original = state !== 'fallback'
  const fallback = (
    <>
      <ArtworkFallback kind={kind} design={design} />
      {showLabel && title && <span className="artwork-title">{title}</span>}
    </>
  )

  return (
    <div
      className={`artwork-surface ${className}`}
      data-artwork-kind={kind}
      data-artwork-state={state}
      style={{ '--art-deep': design.palette.depth, '--art-glow': accent ?? design.palette.light }}
      role={!original && fallbackLabel ? 'img' : undefined}
      aria-label={!original ? fallbackLabel : undefined}
    >
      {original ? (
        <img
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt ?? title ?? ''}
          className="artwork-original"
          loading={loading}
          decoding="async"
          referrerPolicy={referrerPolicy}
          draggable={false}
          onLoad={() => setState('ready')}
          onError={() => setState('fallback')}
        />
      ) : companionCovers.length ? (
        <CoverCollage key={companionCovers.join('\n')} covers={companionCovers} fallback={fallback} loading={loading} />
      ) : fallback}
    </div>
  )
}

export default function CoverArt({
  kind = 'track', entityId, variant, title, description, alt, fallbackLabel, coverArt, srcSet, sizes,
  companionCovers = [], accent, referrerPolicy, className = '', showLabel = false, loading = 'lazy',
}) {
  const src = artworkUrl(coverArt)
  const design = artworkDesign({ kind, entityId, title, description, variant })
  return <ArtworkSurface key={`${kind}/${entityId ?? ''}/${src ?? ''}`} {...{ src, srcSet, sizes, kind, design, title, alt, fallbackLabel, companionCovers, accent, referrerPolicy, className, showLabel, loading }} />
}
