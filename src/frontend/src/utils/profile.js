// Keep in sync with validateDisplayName in src/backend/controllers/authController.js.
export const DISPLAY_NAME_MAX_LENGTH = 50

export function validateDisplayName(value) {
  if (typeof value !== 'string') return { ok: false, message: 'Tên hiển thị không hợp lệ.' }
  const displayName = value.replace(/\s+/g, ' ').trim()
  if (!displayName) return { ok: false, message: 'Tên hiển thị không được để trống.' }
  if ([...displayName].length > DISPLAY_NAME_MAX_LENGTH) {
    return { ok: false, message: `Tên hiển thị tối đa ${DISPLAY_NAME_MAX_LENGTH} ký tự.` }
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(displayName)) return { ok: false, message: 'Tên hiển thị chứa ký tự không hợp lệ.' }
  return { ok: true, displayName }
}

/** First visible character of a name, upper-cased, for the fallback avatar. */
export function userInitial(name, fallback = 'U') {
  const first = typeof name === 'string' ? [...name.trim()][0] : ''
  return first ? first.toLocaleUpperCase('vi') : fallback
}

/** Only http(s) and data:image URLs are rendered as avatar images. */
export function usableAvatarUrl(url) {
  if (typeof url !== 'string') return null
  const value = url.trim()
  return /^(https?:\/\/|data:image\/)/i.test(value) ? value : null
}
