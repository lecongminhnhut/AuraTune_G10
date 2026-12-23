// "Gợi ý cho playlist này": catalog songs that are not in the playlist yet, ranked by how well
// they match the playlist's artists and genres. When the playlist gives no signal (empty, or no
// catalog song shares an artist or genre), popular songs fill the remaining places.
// Pure ranking so the order can be tested without a database.

import { compareIds, genreKey, isAvailableSong } from './homeChartService.js';

export const DEFAULT_SUGGESTION_LIMIT = 10;
export const MAX_SUGGESTION_LIMIT = 20;

const ARTIST_WEIGHT = 3;
const GENRE_WEIGHT = 2;

const artistKey = (song) => (song?.artist_id ? 'id:' + song.artist_id : song?.artist ? 'name:' + String(song.artist).trim().toLowerCase() : '');

const tally = (songs, keyOf) => {
  const counts = new Map();
  for (const song of songs) {
    const key = keyOf(song);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
};

// Removes the playback URL and internal flags; the client plays through /songs/:id/stream.
const publicSong = ({ audio_url: _audioUrl, source: _source, lyrics: _lyrics, ...song }) => song;

/**
 * @param {object[]} playlistSongs songs in the playlist (catalog shape: song_id, artist_id, artist, genre)
 * @param {object[]} catalog every active catalog song
 * @param {Map<string, number>} plays play count per song_id (popularity)
 * @param {{ memberIds?: string[], limit?: number }} options memberIds also covers hidden members
 */
export function rankPlaylistSuggestions(playlistSongs, catalog, plays = new Map(), { memberIds = [], limit = DEFAULT_SUGGESTION_LIMIT } = {}) {
  const members = new Set([...memberIds, ...(playlistSongs ?? []).map((song) => song.song_id)].map(String));
  const artists = tally(playlistSongs ?? [], artistKey);
  const genres = tally(playlistSongs ?? [], (song) => genreKey(song.genre));
  const seen = new Set();
  const candidates = [];
  for (const song of catalog ?? []) {
    const id = String(song.song_id);
    if (members.has(id) || seen.has(id) || !isAvailableSong(song, true)) continue;
    seen.add(id);
    const artistMatches = artists.get(artistKey(song)) ?? 0;
    const genreMatches = genres.get(genreKey(song.genre)) ?? 0;
    const score = artistMatches * ARTIST_WEIGHT + genreMatches * GENRE_WEIGHT;
    const reason = artistMatches ? 'artist' : genreMatches ? 'genre' : 'popular';
    candidates.push({ song, score, reason, playCount: plays.get(id) ?? 0 });
  }
  candidates.sort((a, b) => b.score - a.score || b.playCount - a.playCount || compareIds(a.song.song_id, b.song.song_id));
  return candidates.slice(0, limit).map(({ song, reason, playCount }) => ({ ...publicSong(song), play_count: playCount, reason }));
}

export function parseSuggestionLimit(value) {
  if (value === undefined || value === '') return DEFAULT_SUGGESTION_LIMIT;
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= 1 && limit <= MAX_SUGGESTION_LIMIT ? limit : null;
}
