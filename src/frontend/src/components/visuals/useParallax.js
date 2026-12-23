import { useEffect, useRef } from 'react'
import { getCoverPalette } from './coverPalette.js'

const interactive = 'a, button, input, select, textarea, label, [role="button"], [contenteditable], [draggable="true"]'
const clamp = (value) => Math.max(-1, Math.min(1, value))
const center = () => ({ x: 0, y: 0, dragX: 0, dragY: 0, at: -Infinity })

function positionIn(event, rect) {
  return {
    x: clamp(2 * (event.clientX - rect.left) / rect.width - 1),
    y: clamp(2 * (event.clientY - rect.top) / rect.height - 1),
  }
}

export function useParallax(root, enabled) {
  const pointer = useRef(center())

  useEffect(() => {
    if (!enabled || !root.current) return
    const shell = root.current
    let drag, card, cardBounds, banner, bannerBounds, glowTimer

    const resetCard = () => {
      clearTimeout(glowTimer)
      card?.removeAttribute('data-aura-tilting')
      card?.style.removeProperty('--artwork-light')
    }

    const setArtworkLight = (owner, holdingTouch) => {
      const artwork = owner?.querySelector('[data-artwork-kind]')
      if (!artwork) return
      owner.style.setProperty('--artwork-light', artwork.style.getPropertyValue('--art-glow'))
      if (holdingTouch || artwork.dataset.artworkKind === 'genre' || shell.dataset.auraQuality !== 'high') return

      glowTimer = setTimeout(async () => {
        const img = artwork.querySelector('img')
        if (!img?.complete || !img.naturalWidth) return
        const source = img.currentSrc || img.src
        const palette = await getCoverPalette(source)
        if (palette && card === owner && owner.isConnected && (img.currentSrc || img.src) === source) {
          owner.style.setProperty('--artwork-light', palette.primary)
        }
      }, 140)
    }

    const resetSurfaces = () => {
      resetCard()
      banner?.style.removeProperty('--banner-x')
      banner?.style.removeProperty('--banner-y')
      card = banner = null
    }
    const endDrag = () => {
      drag = null
      pointer.current.dragX = pointer.current.dragY = 0
    }
    const reset = () => {
      endDrag()
      resetSurfaces()
      pointer.current = center()
    }
    const down = (event) => {
      if (!event.isPrimary || event.button !== 0) return
      const target = event.target
      if (!(target instanceof Element) || target.closest(interactive)) return
      if (!target.matches('[data-aura-pan]') && !target.closest('[data-aura-banner]')) return
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
    }
    const move = (event) => {
      if (!event.isPrimary) return
      const target = event.target instanceof Element ? event.target : null
      const nextCard = target?.closest('[data-aura-tilt]:not(:disabled)') ?? null
      const nextBanner = target?.closest('[data-aura-banner]') ?? null
      const dragging = drag?.id === event.pointerId
      if (event.pointerType === 'touch' && !dragging && !nextCard) return

      const point = pointer.current
      point.x = clamp(2 * event.clientX / window.innerWidth - 1)
      point.y = clamp(2 * event.clientY / window.innerHeight - 1)
      point.at = performance.now()
      if (dragging) {
        point.dragX = clamp((event.clientX - drag.x) / 180)
        point.dragY = clamp((event.clientY - drag.y) / 180)
      }

      if (card !== nextCard) {
        resetCard()
        card = nextCard
        cardBounds = card?.getBoundingClientRect()
        setArtworkLight(card, event.pointerType === 'touch')
      }
      if (cardBounds?.width && cardBounds.height && card) {
        const { x, y } = positionIn(event, cardBounds)
        const angle = event.pointerType === 'touch' ? 2 : card.dataset.auraTilt === 'banner' ? 3 : 5
        card.style.setProperty('--tilt-x', (-y * angle).toFixed(2) + 'deg')
        card.style.setProperty('--tilt-y', (x * angle).toFixed(2) + 'deg')
        card.style.setProperty('--light-x', ((x + 1) * 50).toFixed(1) + '%')
        card.style.setProperty('--artwork-x', (x * (angle > 2 ? 3 : 1.25)).toFixed(1) + 'px')
        card.style.setProperty('--artwork-y', (y * (angle > 2 ? 2 : 1)).toFixed(1) + 'px')
        card.setAttribute('data-aura-tilting', '')
      }

      if (banner !== nextBanner) {
        banner?.style.removeProperty('--banner-x')
        banner?.style.removeProperty('--banner-y')
        banner = nextBanner
        bannerBounds = banner?.getBoundingClientRect()
      }
      if (bannerBounds?.width && bannerBounds.height && banner) {
        const { x, y } = positionIn(event, bannerBounds)
        banner.style.setProperty('--banner-x', (x * 15).toFixed(1) + 'px')
        banner.style.setProperty('--banner-y', (y * 9).toFixed(1) + 'px')
      }
    }
    const up = event => {
      if (drag?.id === event.pointerId) endDrag()
      if (event.pointerType === 'touch') reset()
    }
    const exit = event => { if (!shell.contains(event.relatedTarget)) reset() }

    shell.addEventListener('pointerdown', down, { passive: true })
    shell.addEventListener('pointermove', move, { passive: true })
    shell.addEventListener('pointerout', exit, { passive: true })
    shell.addEventListener('scroll', resetSurfaces, { capture: true, passive: true })
    window.addEventListener('pointerup', up, { passive: true })
    window.addEventListener('pointercancel', up, { passive: true })
    window.addEventListener('resize', resetSurfaces, { passive: true })
    window.addEventListener('blur', reset)
    return () => {
      shell.removeEventListener('pointerdown', down)
      shell.removeEventListener('pointermove', move)
      shell.removeEventListener('pointerout', exit)
      shell.removeEventListener('scroll', resetSurfaces, true)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('resize', resetSurfaces)
      window.removeEventListener('blur', reset)
      reset()
    }
  }, [root, enabled])

  return pointer
}
