import { Fragment } from 'react'
import { Link } from '../../utils/navigation.jsx'

export default function ArtistCredits({ track, onNavigate }) {
  const credits = track.artistCredits ?? track.artist_credits
  if (!credits?.length) return track.artist ?? null
  return credits.map(({ id, name, is_public }, index) => (
    <Fragment key={id ?? index}>
      {index > 0 && ', '}
      {id && is_public === true
        ? <Link to={`/artist/${encodeURIComponent(id)}`} onClick={onNavigate} className="hover:text-white hover:underline">{name}</Link>
        : name}
    </Fragment>
  ))
}
