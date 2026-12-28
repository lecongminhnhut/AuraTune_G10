// Feature 046 (FR-001..FR-005): share with the Web Share API when the device has it, otherwise copy
// the link. Results: 'shared' | 'copied' | 'cancelled' | 'failed'. The caller shows no message
// for 'cancelled' (FR-004).
const browser = () => ({ origin: globalThis.location?.origin, nav: globalThis.navigator, doc: globalThis.document })

// Copy through a hidden text field. Used when the Clipboard API is missing (pages not served over
// HTTPS or localhost) or refuses to write (permission denied, for example in embedded browsers).
function legacyCopy(doc, text) {
  if (!doc?.body || typeof doc.createElement !== 'function' || typeof doc.execCommand !== 'function') return false
  const previousFocus = doc.activeElement
  const field = doc.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.setAttribute('aria-hidden', 'true')
  Object.assign(field.style, { position: 'fixed', top: '0', left: '0', opacity: '0', pointerEvents: 'none' })
  // A modal dialog makes the rest of the page inert: outside it the field cannot be selected, and the
  // browser reports a copy that never happened.
  const host = previousFocus?.closest?.('dialog[open]') ?? doc.body
  host.appendChild(field)
  try {
    field.select()
    return doc.execCommand('copy') === true
  } catch {
    return false
  } finally {
    field.remove()
    previousFocus?.focus?.({ preventScroll: true })
  }
}

async function copyText({ nav, doc }, url) {
  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(url)
      return 'copied'
    } catch {
      // Fall back to the text-field copy below.
    }
  }
  return legacyCopy(doc, url) ? 'copied' : 'failed'
}

export async function shareLink(path, title, { origin, nav, doc } = browser()) {
  const url = new URL(path, origin).toString()
  if (!nav?.share) return copyText({ nav, doc }, url)
  try {
    await nav.share({ title, url })
    return 'shared'
  } catch (error) {
    if (error?.name === 'AbortError') return 'cancelled'
    // The share sheet exists but could not open (for example NotAllowedError): copy the link instead.
    return copyText({ nav, doc }, url)
  }
}

export const shareMessage = (result) => ({
  shared: 'Đã mở hộp thoại chia sẻ.',
  copied: 'Đã sao chép liên kết vào bộ nhớ tạm.',
  failed: 'Không thể chia sẻ lúc này. Hãy thử sao chép liên kết từ thanh địa chỉ.',
})[result]

// FR-005: album links are available now that the backend serves public album details.
// Keep song sharing search-first by default; callers may opt into album links when useful.
export const ALBUM_SHARE_LINKS = false

export const trackSharePath = (track, { albumLinks = ALBUM_SHARE_LINKS } = {}) => (albumLinks && track.albumId
  ? `/album/${encodeURIComponent(track.albumId)}?track=${encodeURIComponent(track.id)}`
  : `/search?q=${encodeURIComponent(track.title)}`)
