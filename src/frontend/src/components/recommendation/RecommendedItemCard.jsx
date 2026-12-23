import React, { useContext } from 'react';
import Icon from '../common/Icon.jsx';
import PlaylistArtwork from '../playlist/PlaylistArtwork.jsx';
import { artworkUrl } from '../playlist/artworkDesign.js';
import TrackCover, { trackArtwork } from '../song/TrackCover.jsx';
import MediaCardInfo from '../common/MediaCardInfo.jsx';
import { AlbumArtwork, ArtistAvatar } from '../playlist/MediaCards.jsx';
import { Link, navigate } from '../../utils/navigation.jsx';
import { PlayerContext } from '../../context/PlayerContext.jsx';
import { useStore } from '../../context/AppStore.jsx';
import { cardTrackOf, isCardTrackCurrent, playCardTrackInBar, stopCardClick } from '../../utils/cardPlayback.js';

/**
 * RecommendedItemCard (Feature 102 - T016, FR-007, SC-004)
 * Polymorphic card rendering song, album, artist, or playlist recommendation.
 * 1-click interactions:
 *  - Song card: plays the song and opens the full-screen player
 *  - Song play button: plays (or pauses/resumes) the song in the bottom player and stays on the page
 *  - Album / Artist / Playlist: navigates to /album/:id, /artist/:id, /playlist/:id
 */
export default function RecommendedItemCard({ item, onPlaySong }) {
  const player = useContext(PlayerContext);
  let store = null;
  try {
    store = useStore();
  } catch {
    store = null;
  }

  if (!item) return null;

  const { type, id, title, subtitle, image_url, badge, target_id, extra } = item;
  const targetId = target_id || id;
  const knownPlaylist = type === 'playlist' ? store?.findPlaylistById?.(targetId) : null;
  const knownTrack = type === 'song' ? store?.findTrack?.(targetId) : null;
  const isSong = type === 'song';
  const isCurrent = isSong && isCardTrackCurrent(player, targetId);
  const isActive = isCurrent && Boolean(player?.isPlaying);

  const openSong = (e) => {
    stopCardClick(e);
    if (onPlaySong) {
      onPlaySong(item);
      return;
    }
    player?.playTrack?.(cardTrackOf(item, store?.findTrack));
  };

  const playInBar = (e) => {
    e.preventDefault();
    e.stopPropagation();
    playCardTrackInBar(player, cardTrackOf(item, store?.findTrack));
  };

  const getTargetUrl = () => {
    switch (type) {
      case 'album':
        return `/album/${targetId}`;
      case 'artist':
        return `/artist/${targetId}`;
      case 'playlist':
        return `/playlist/${targetId}`;
      case 'song':
      default:
        return null;
    }
  };

  const targetUrl = getTargetUrl();

  const getBadgeStyle = () => {
    if (badge === 'Phổ biến') {
      return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    }
    if (badge === 'Thịnh hành') {
      return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
    }
    return 'bg-violet-500/20 text-violet-300 border-violet-500/30';
  };

  const cardContent = (
    <article
      data-aura-tilt="card"
      data-testid={`recommended-card-${type}-${targetId}`}
      className="aura-card group relative flex h-full min-w-0 cursor-pointer flex-col justify-between rounded-xl p-3.5"
    >
      <div>
        <div className="artwork-card-frame aspect-square w-full rounded-lg">
          {type === 'artist' ? (
            <div className="mx-auto h-full w-full overflow-hidden rounded-full shadow-xl">
              <ArtistAvatar artist={{ id: targetId, imageUrl: image_url, name: title }} />
            </div>
          ) : type === 'song' ? (
            <TrackCover track={{ id: targetId, title, coverUrl: artworkUrl(image_url) ?? trackArtwork(knownTrack), cover: extra?.cover ?? image_url }} className="h-full w-full rounded-lg" />
          ) : type === 'playlist' ? (
            <PlaylistArtwork playlist={{ ...knownPlaylist, id: targetId, title, coverUrl: knownPlaylist?.coverUrl ?? artworkUrl(image_url), cover: knownPlaylist?.cover ?? extra?.cover ?? image_url }} className="h-full w-full rounded-lg" />
          ) : (
            <AlbumArtwork album={{ id: targetId, title, coverArt: artworkUrl(image_url), cover: extra?.cover ?? image_url }} className="h-full w-full rounded-lg" />
          )}

          {badge && (
            <span
              className={`pointer-events-none absolute left-2 top-2 z-10 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase backdrop-blur-md shadow-sm ${getBadgeStyle()}`}
            >
              {badge}
            </span>
          )}

          {isSong && (
            <button
              type="button"
              onClick={playInBar}
              aria-label={isActive ? `Tạm dừng bài hát ${title}` : `Phát ngay bài hát ${title}`}
              title={isActive ? 'Tạm dừng' : 'Phát ở trình phát bên dưới'}
              className={`absolute bottom-2 right-2 z-20 grid h-10 w-10 place-items-center rounded-full bg-violet-300 text-zinc-950 shadow-xl transition duration-300 hover:scale-105 hover:bg-violet-200 focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${isCurrent ? '' : '[@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100'}`}
            >
              <Icon name={isActive ? 'pause' : 'play'} size={18} />
            </button>
          )}
        </div>

        <MediaCardInfo
          className="mt-3"
          title={isSong ? (
            // The title button stretches over the whole card (after:inset-0), so clicking the cover
            // or the title opens the song, while the play button above it only plays in the bottom bar.
            <button
              type="button"
              onClick={openSong}
              className="block w-full truncate text-left text-sm font-semibold text-white group-hover:underline focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-violet-300"
            >
              {title}
            </button>
          ) : <p className="truncate text-sm font-semibold text-white group-hover:underline">{title}</p>}
          artist={subtitle}
          artistClassName="mt-1 truncate text-xs text-zinc-400"
        />
      </div>

      {!isSong && (
        <div className="mt-2 text-[10px] text-zinc-500 uppercase tracking-widest font-medium">
          {type === 'album' ? 'Album' : type === 'artist' ? 'Nghệ sĩ' : 'Tuyển tập'}
        </div>
      )}
    </article>
  );

  if (isSong) return cardContent;

  return (
    <Link
      to={targetUrl}
      className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 rounded-xl"
    >
      {cardContent}
    </Link>
  );
}
