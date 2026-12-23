import { useCallback, useEffect, useRef, useState } from 'react';
import { loadArtistProfile } from '../services/artistProfileService.js';

export const ARTIST_FOLLOWERS_CHANGED_EVENT = 'auratune-artist-followers-changed';

// Reads the profile again after a confirmed follow or unfollow, for the new follower count. The
// page keeps showing the current profile (and its follow button) until the new one arrives; a
// failed or outdated answer changes nothing.
export function watchArtistFollowers({ artistId, target, onArtist, load = loadArtistProfile }) {
  let controller = null;
  const refresh = () => {
    controller?.abort();
    const current = new AbortController();
    controller = current;
    load(artistId, { signal: current.signal }).then(artist => {
      if (!current.signal.aborted) onArtist(artist);
    }).catch(() => {});
  };
  target?.addEventListener?.(ARTIST_FOLLOWERS_CHANGED_EVENT, refresh);
  return () => {
    controller?.abort();
    target?.removeEventListener?.(ARTIST_FOLLOWERS_CHANGED_EVENT, refresh);
  };
}

export function useArtistProfile(artistId) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ artistId: null, attempt: -1, status: 'loading', artist: null });
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    const controller = new AbortController();
    setState({ artistId, attempt, status: 'loading', artist: null });
    loadArtistProfile(artistId, { signal: controller.signal }).then(artist => {
      if (!controller.signal.aborted && current === generation.current) setState({ artistId, attempt, status: 'ready', artist });
    }).catch(error => {
      if (controller.signal.aborted || current !== generation.current) return;
      setState({ artistId, attempt, status: ['not-found', 'invalid-id'].includes(error.kind) ? 'not-found' : 'error', artist: null });
    });
    return () => { controller.abort(); generation.current++; };
  }, [artistId, attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  useEffect(() => watchArtistFollowers({
    artistId,
    target: globalThis,
    onArtist: artist => setState(shown => shown.artistId === artistId && shown.status === 'ready' ? { ...shown, artist } : shown),
  }), [artistId]);
  // Hide the previous identity during render, before the next effect runs.
  const active = state.artistId === artistId && state.attempt === attempt ? state : { status: 'loading', artist: null };
  return { ...active, retry };
}
