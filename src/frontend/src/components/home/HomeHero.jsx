import { Play } from '../icons/index.jsx'
import AuraIcon from '../icons/AuraIcon.jsx'
import Logo from '../common/Logo.jsx'
import ArtistCredits from '../song/ArtistCredits.jsx'
import TrackCover, { trackArtwork } from '../song/TrackCover.jsx'
import { paletteStyle, useCoverPalette } from '../visuals/coverPalette.js'
import { useVisualPreferences } from '../visuals/visualPreferences.js'
import { Link } from '../../utils/navigation.jsx'

export default function HomeHero({ listenerName, track, catalogReady, canPlayMix, onPlayMix }) {
  const { quality } = useVisualPreferences()
  const source = trackArtwork(track)
  const palette = useCoverPalette(quality === 'off' ? null : source)

  return (
    <section className="home-hero" data-testid="home-hero" aria-labelledby="home-hero-title" data-aura-banner data-aura-pan style={paletteStyle(palette)}>
      <div className="home-hero-wash" aria-hidden="true" />
      <div className="home-hero-layout">
        <div className="home-hero-copy">
          <div data-cinematic-logo><Logo variant="feature" decorative /></div>
          <h1 id="home-hero-title" data-cinematic-title>Tối nay, <span>nghe gì?</span></h1>
          <p>
            <span className="block truncate font-semibold text-white">{listenerName?.trim() ? `Chào ${listenerName.trim()}!` : 'Xin chào!'}</span>
            Phát Aura Mix để nghe liên tục hoặc chọn một bài trong phần gợi ý bên dưới.
          </p>
          <div className="home-hero-actions">
            <button type="button" className="home-hero-play aura-play-button" disabled={!canPlayMix} onClick={onPlayMix}>
              <Play size={18} fill="currentColor" aria-hidden="true" />
              {catalogReady ? 'Phát Aura Mix' : 'Đang tải kho nhạc…'}
            </button>
            <Link to="/explore" className="home-hero-explore">Khám phá <AuraIcon name="discover" size={17} /></Link>
          </div>
        </div>

        <figure className="home-hero-feature">
          <div className="home-hero-stage">
            <div className="home-hero-light-sweep" aria-hidden="true" />
            <div className="home-hero-orbit" aria-hidden="true" />
            <div className="home-hero-glints" aria-hidden="true" />
            <div className="home-hero-vinyl" aria-hidden="true">
              <div className="home-hero-vinyl-label">
                {track && <TrackCover track={track} loading="eager" className="h-full w-full rounded-full" />}
              </div>
            </div>
            {track && <div className="home-hero-sleeve">
              <div className="home-hero-sleeve-frame" data-aura-tilt="media" data-cover-light>
                <TrackCover track={track} loading="eager" className="h-full w-full rounded-[inherit]" />
              </div>
            </div>}
          </div>
          {track && <figcaption className="home-hero-track">
            <span>{track.title}</span>
            <span><ArtistCredits track={track} /></span>
          </figcaption>}
        </figure>
      </div>
    </section>
  )
}
