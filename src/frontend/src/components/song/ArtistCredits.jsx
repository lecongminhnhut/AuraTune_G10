import { Fragment } from 'react'
import { Link } from '../../utils/navigation.jsx'

export default function ArtistCredits({ track, onNavigate, linkArtists = true }) {
  const credits = track.artistCredits ?? track.artist_credits
  if (!credits?.length) return track.artist ?? null
  return credits.map(({ id, name, is_public, is_featured }, index) => (
    <Fragment key={id ?? index}>
      {index > 0 && (is_featured && !credits[index - 1].is_featured ? ' feat. ' : ', ')}
      {linkArtists && id && is_public === true
        ? <Link to={`/artist/${encodeURIComponent(id)}`} onClick={onNavigate} className="hover:text-white hover:underline">{name}</Link>
        : name}
    </Fragment>
  ))
}
