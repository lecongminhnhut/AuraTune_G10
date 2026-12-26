import { useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { isAuthPath } from '../../utils/navigation.jsx'
import { useVisualPreferences } from '../visuals/visualPreferences.js'
import { paletteStyle } from '../visuals/coverPalette.js'

const focusSelector = 'button, input, textarea, select, a[href], [tabindex]'

export default function FullscreenPlayerRoot({ dialogRef, isOpen, artwork, openerRef, onClose, queueOpen, onCloseQueue, playlistDialogOpen, children }) {
  const { quality, palette } = useVisualPreferences()

  useLayoutEffect(() => {
    if (!isOpen) return undefined
    const dialog = dialogRef.current
    const opener = openerRef.current
    dialog.showModal()
    dialog.querySelector('[data-player-close]')?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      // The background becomes eligible for focus again after the React commit.
      requestAnimationFrame(() => {
        if (dialog.open || isAuthPath(window.location.pathname) || !opener?.isConnected || opener.closest('[inert]')) return
        const active = document.activeElement
        if (active === document.body || dialog.contains(active)) opener.focus({ preventScroll: true })
      })
    }
  }, [dialogRef, isOpen, openerRef])

  const handleKeyDown = (event) => {
    if (event.defaultPrevented) return
    if (playlistDialogOpen) {
      // The playlist dialog handles Escape itself. Prevent the native outer dialog from closing too.
      if (event.key === 'Escape') event.preventDefault()
      return
    }
    const dialog = event.currentTarget
    if (event.key === 'Escape' && queueOpen && event.target.closest('#playback-queue')) {
      event.preventDefault()
      dialog.querySelector('[aria-controls="playback-queue"]')?.focus({ preventScroll: true })
      onCloseQueue()
      return
    }
    if (event.key !== 'Tab') return
    const focusable = [...dialog.querySelectorAll(focusSelector)].filter(element =>
      element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') &&
      element.getClientRects().length && getComputedStyle(element).visibility === 'visible')
    const first = focusable[0]
    const last = focusable.at(-1)
    if (!first || document.activeElement !== (event.shiftKey ? first : last)) return
    event.preventDefault()
    const target = event.shiftKey ? last : first
    target.focus()
  }

  if (typeof document === 'undefined') return null
  return createPortal(
    <dialog
      ref={dialogRef}
      id="full-screen-player"
      className="fullscreen-player-root"
      aria-modal="true"
      aria-hidden={!isOpen}
      aria-labelledby="now-playing-title"
      data-aura-quality={isOpen ? quality : undefined}
      data-queue={isOpen && queueOpen ? 'player' : undefined}
      data-aura-pan
      style={paletteStyle(palette)}
      onCancel={(event) => { event.preventDefault(); if (!playlistDialogOpen) onClose() }}
      onKeyDown={handleKeyDown}
    >
      {isOpen && artwork && quality !== 'off' && <div className="cinematic-player-backplate" aria-hidden="true">
        <img key={artwork} src={artwork} alt="" draggable={false} onError={(event) => { event.currentTarget.hidden = true }} />
      </div>}
      {children}
    </dialog>,
    document.body,
  )
}
