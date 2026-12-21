import React, { useContext } from 'react';
import Icon from '../common/Icon.jsx';
import PlaylistArtwork from '../playlist/PlaylistArtwork.jsx';
import { artworkUrl } from '../playlist/artworkDesign.js';
import TrackCover, { trackArtwork } from '../song/TrackCover.jsx';
import MediaCardInfo from '../common/MediaCardInfo.jsx';
import { Link } from '../../utils/navigation.jsx';
import { PlayerContext } from '../../context/PlayerContext.jsx';
import { useStore } from '../../context/AppStore.jsx';

/**
 * MoodItemCard (Feature 103 - T017, FR-007, SC-004)
 * Polymorphic card rendering Song or Playlist matching active mood/context.
 * Strictly 2 entity types: 'song' and 'playlist' (no albums, no artists).
 * 1-click interactions:
 *  - Song: calls player.playTrack() immediately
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
  const knownPlaylist = isSong ? null : store?.findPlaylistById?.(targetId);
  const knownTrack = isSong ? store?.findTrack?.(targetId) : null;

  const handlePlaySong = (e) => {
    e?.preventDefault();
    e?.stopPropagation();

    if (onPlaySong) {
      onPlaySong(item);
      return;
    }

    const existingTrack = store?.findTrack?.(targetId);
    const track = existingTrack || {
      id: targetId,
      title,
      artist: subtitle,
      artistId: extra?.artist_id,
      duration: extra?.duration,
      audioUrl: extra?.audio_url || `/api/v1/songs/${targetId}/stream`,
      cover: image_url,
    };

    if (player?.playTrack) {
      player.playTrack(track);
    }
  };

  const playlistUrl = `/playlist/${targetId}`;

  return (
    <article
      data-aura-tilt="card"
      data-testid="mood-item-card"
      data-entity-type={type}
      className="aura-card group relative flex flex-col rounded-2xl p-3"
    >
      <div className="artwork-card-frame mb-3 aspect-square w-full rounded-xl">
        {isSong
          ? <TrackCover track={{ id: targetId, title, coverUrl: artworkUrl(image_url) ?? trackArtwork(knownTrack), cover: extra?.cover ?? image_url }} className="h-full w-full rounded-xl" />
          : <PlaylistArtwork playlist={{ ...knownPlaylist, id: targetId, title, coverUrl: knownPlaylist?.coverUrl ?? artworkUrl(image_url), cover: knownPlaylist?.cover ?? extra?.cover ?? image_url }} className="h-full w-full rounded-xl" />}

        {/* Badge */}
        {badge && (
          <div className="absolute left-2.5 top-2.5 z-10">
            <span className="inline-flex items-center rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-zinc-100 backdrop-blur-md ring-1 ring-white/10">
              {badge}
            </span>
          </div>
        )}

        <div className="absolute bottom-2 right-2 z-10 transition duration-200 [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100">
          {isSong ? (
            <button
              type="button"
              onClick={handlePlaySong}
              aria-label={`Phát ngay bài hát ${title}`}
              className="grid h-10 w-10 place-items-center rounded-full bg-sky-200 text-zinc-950 shadow-lg shadow-black/50 transition hover:bg-white active:scale-95"
            >
              <Icon name="play" size={22} className="ml-0.5" />
            </button>
          ) : (
            <Link
              to={playlistUrl}
              aria-label={`Mở danh sách phát ${title}`}
              className="grid h-10 w-10 place-items-center rounded-full bg-white text-zinc-950 shadow-lg shadow-black/50 transition active:scale-95"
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
          <button
            type="button"
            onClick={handlePlaySong}
            className="block w-full text-left font-bold text-zinc-100 transition-colors hover:text-sky-300"
          >
            <span className="line-clamp-1 text-sm">{title}</span>
          </button>
        ) : (
          <Link
            to={playlistUrl}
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
