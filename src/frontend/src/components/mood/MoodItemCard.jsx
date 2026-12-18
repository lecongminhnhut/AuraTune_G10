import React, { useContext } from 'react';
import Icon from '../common/Icon.jsx';
import CoverArt from '../playlist/CoverArt.jsx';
import TrackCover from '../song/TrackCover.jsx';
import MediaCardInfo from '../common/MediaCardInfo.jsx';
import { Link, navigate } from '../../utils/navigation.jsx';
import { PlayerContext } from '../../context/PlayerContext.jsx';
import { useStore } from '../../context/AppStore.jsx';
import { cardTrackOf, isCardTrackCurrent, playCardTrackInBar, stopCardClick } from '../../utils/cardPlayback.js';

/**
 * MoodItemCard (Feature 103 - T017, FR-007, SC-004)
 * Polymorphic card rendering Song or Playlist matching active mood/context.
 * Strictly 2 entity types: 'song' and 'playlist' (no albums, no artists).
 * 1-click interactions:
 *  - Song card: plays the song and opens the full-screen player
 *  - Song play button: plays (or pauses/resumes) the song in the bottom player and stays on the page
 *  - Playlist: navigates to /playlist/:id
 */
export default function MoodItemCard({ item, onPlaySong }) {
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

  const playlistUrl = `/playlist/${targetId}`;

  return (
    <article
      data-testid="mood-item-card"
      data-entity-type={type}
      className="group relative flex flex-col rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3 transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.06] hover:shadow-xl hover:shadow-black/40"
    >
      {/* Artwork container */}
      <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-xl bg-zinc-900">
        {isSong
          ? <TrackCover track={{ id: targetId, title, coverUrl: image_url, cover: extra?.cover }} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
          : <CoverArt variant={image_url} coverArt={/^https?:\/\//i.test(image_url || '') ? image_url : undefined} title={title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}

        {/* Badge */}
        {badge && (
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-10">
            <span className="inline-flex items-center rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-zinc-100 backdrop-blur-md ring-1 ring-white/10">
              {badge}
            </span>
          </div>
        )}

        {/* Hover action overlay */}
        {/* z-10 keeps the button above the stretched song title; clicks elsewhere fall through to it. */}
        <div className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${isCurrent ? 'opacity-100' : 'opacity-0'}`}>
          {isSong ? (
            <button
              type="button"
              onClick={playInBar}
              aria-label={isActive ? `Tạm dừng bài hát ${title}` : `Phát ngay bài hát ${title}`}
              title={isActive ? 'Tạm dừng' : 'Phát ở trình phát bên dưới'}
              className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full bg-sky-400 text-zinc-950 shadow-lg shadow-sky-400/40 transition-transform duration-200 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95"
            >
              <Icon name={isActive ? 'pause' : 'play'} size={22} className={isActive ? '' : 'ml-0.5'} />
            </button>
          ) : (
            <Link
              href={playlistUrl}
              onClick={(e) => {
                e.preventDefault();
                navigate(playlistUrl);
              }}
              aria-label={`Mở danh sách phát ${title}`}
              className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-zinc-950 shadow-lg shadow-white/30 transition-transform duration-200 hover:scale-110 active:scale-95"
            >
              <Icon name="arrowRight" size={20} />
            </Link>
          )}
        </div>
      </div>

      {/* Item info */}
      <MediaCardInfo
        className="flex flex-1 flex-col justify-between"
        title={isSong ? (
          // Stretched over the whole card (after:inset-0): clicking the cover or the title opens the song.
          <button
            type="button"
            onClick={openSong}
            className="block w-full text-left font-bold text-zinc-100 transition-colors hover:text-sky-300 focus-visible:outline-none after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-sky-300"
          >
            <span className="line-clamp-1 text-sm">{title}</span>
          </button>
        ) : (
          <Link
            href={playlistUrl}
            onClick={(e) => {
              e.preventDefault();
              navigate(playlistUrl);
            }}
            className="block font-bold text-zinc-100 transition-colors hover:text-sky-300"
          >
            <span className="line-clamp-1 text-sm">{title}</span>
          </Link>
        )}
        artist={subtitle}
        artistClassName="mt-1 line-clamp-1 text-xs text-zinc-400"
      />
    </article>
  );
}
