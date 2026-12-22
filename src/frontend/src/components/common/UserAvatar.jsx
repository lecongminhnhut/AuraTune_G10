import { useState } from 'react'
import { usableAvatarUrl, userInitial } from '../../utils/profile.js'

/**
 * Stateless avatar: the profile image, or the name's initial when there is no
 * usable image or it failed to load.
 */
export function AvatarView({ name, avatarUrl, failed = false, onError, className = '', fallbackClassName = '', imageClassName = '' }) {
  const src = usableAvatarUrl(avatarUrl)
  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        // Google profile photos (lh3.googleusercontent.com) often refuse
        // requests that carry a Referer from another site.
        referrerPolicy="no-referrer"
        draggable={false}
        onError={onError}
        className={`${className} ${imageClassName} object-cover`.trim()}
      />
    )
  }
  return (
    <span aria-hidden="true" className={`${className} ${fallbackClassName} grid place-items-center font-bold`.trim()}>
      {userInitial(name)}
    </span>
  )
}

/** Avatar that falls back to the initial when the image is missing or broken. */
export default function UserAvatar({ name, avatarUrl, ...props }) {
  // Remember which URL failed so a new avatar URL is tried again.
  const [failedUrl, setFailedUrl] = useState(null)
  const src = usableAvatarUrl(avatarUrl)
  return (
    <AvatarView
      {...props}
      name={name}
      avatarUrl={src}
      failed={Boolean(src) && failedUrl === src}
      onError={() => setFailedUrl(src)}
    />
  )
}
