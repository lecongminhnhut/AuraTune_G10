import { indexCatalog, loadCatalog } from './catalogRepository.js';

/**
 * Mood Catalog Repository (Feature 103)
 * Strictly queries active Songs and public Mood Playlists (FR-003, FR-008).
 * Never returns albums or artists.
 */

export const MOOD_SONG_CATALOG = [
  {
    id: 't8',
    song_id: 't8',
    title: 'Midnight Coffee',
    subtitle: 'AuraTune Studio',
    artist: 'AuraTune Studio',
    artist_id: 'auratune-studio',
    album: 'Lofi bên cửa sổ',
    album_id: 'al-lofi-cua-so',
    genre: 'lofi',
    duration: 204,
    mood_tags: ['chill', 'focus', 'study_work', 'late_night'],
    audio_url: '/api/v1/songs/t8/stream',
    image_url: 'ocean',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 't9',
    song_id: 't9',
    title: 'Rainy Window',
    subtitle: 'AuraTune Studio',
    artist: 'AuraTune Studio',
    artist_id: 'auratune-studio',
    album: 'Lofi bên cửa sổ',
    album_id: 'al-lofi-cua-so',
    genre: 'lofi',
    duration: 178,
    mood_tags: ['chill', 'late_night', 'melancholy'],
    audio_url: '/api/v1/songs/t9/stream',
    image_url: 'night',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 't10',
    song_id: 't10',
    title: 'Slow Afternoon',
    subtitle: 'AuraTune Studio',
    artist: 'AuraTune Studio',
    artist_id: 'auratune-studio',
    album: 'Deep Focus',
    album_id: 'al-deep-focus',
    genre: 'chill',
    duration: 252,
    mood_tags: ['focus', 'study_work', 'chill'],
    audio_url: '/api/v1/songs/t10/stream',
    image_url: 'forest',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 't1',
    song_id: 't1',
    title: 'Nàng thơ',
    subtitle: 'Hoàng Dũng',
    artist: 'Hoàng Dũng',
    artist_id: 'hoang-dung',
    album: '25',
    album_id: 'al-25',
    genre: 'ballad',
    duration: 261,
    mood_tags: ['chill', 'travel_commute'],
    audio_url: '/api/v1/songs/t1/stream',
    image_url: 'rose',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 't2',
    song_id: 't2',
    title: 'Bước qua mùa cô đơn',
    subtitle: 'Vũ.',
    artist: 'Vũ.',
    artist_id: 'vu',
    album: 'Một vạn năm',
    album_id: 'al-mot-van-nam',
    genre: 'indie',
    duration: 248,
    mood_tags: ['melancholy', 'late_night'],
    audio_url: '/api/v1/songs/t2/stream',
    image_url: 'night',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 't3',
    song_id: 't3',
    title: 'Có em',
    subtitle: 'Madihu, Low G',
    artist: 'Madihu, Low G',
    artist_id: 'madihu',
    album: 'Có em',
    album_id: 'al-co-em',
    genre: 'rnb',
    duration: 224,
    mood_tags: ['chill', 'travel_commute'],
    audio_url: '/api/v1/songs/t3/stream',
    image_url: 'sunset',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 't4',
    song_id: 't4',
    title: 'Thích em hơi nhiều',
    subtitle: 'Wren Evans',
    artist: 'Wren Evans',
    artist_id: 'wren-evans',
    album: 'Loi Choi',
    album_id: 'al-loi-choi',
    genre: 'vpop',
    duration: 192,
    mood_tags: ['energetic', 'workout'],
    audio_url: '/api/v1/songs/t4/stream',
    image_url: 'violet',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 't5',
    song_id: 't5',
    title: 'Chuyện rằng',
    subtitle: 'Thịnh Suy',
    artist: 'Thịnh Suy',
    artist_id: 'thinh-suy',
    album: 'Chuyện rằng',
    album_id: 'al-chuyen-rang',
    genre: 'indie',
    duration: 253,
    mood_tags: ['chill', 'melancholy'],
    audio_url: '/api/v1/songs/t5/stream',
    image_url: 'ocean',
    is_active: true,
    deleted_at: null,
  },
  // Inactive/deleted fixtures for boundary testing
  {
    id: 't-deleted',
    song_id: 't-deleted',
    title: 'Deleted Track',
    is_active: false,
    deleted_at: '2026-01-01T00:00:00Z',
  },
];

export const MOOD_PLAYLIST_CATALOG = [
  {
    id: 'lofi-chill',
    title: 'Lofi bên cửa sổ',
    subtitle: 'AuraTune Official',
    description: 'Nhịp beat chậm rãi để thư giãn và tập trung',
    track_count: 32,
    is_official: true,
    cover: 'ocean',
    image_url: 'ocean',
    mood_tags: ['chill', 'late_night', 'study_work'],
    status: 'Public',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 'deep-focus',
    title: 'Deep Focus Ambient',
    subtitle: 'AuraTune Official',
    description: 'Không gian âm thanh tối giản giúp tập trung cao độ',
    track_count: 20,
    is_official: true,
    cover: 'forest',
    image_url: 'forest',
    mood_tags: ['focus', 'study_work'],
    status: 'Public',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 'aura-mix',
    title: 'Aura Mix hôm nay',
    subtitle: 'Tuyển tập thịnh hành',
    description: 'Năng lượng bùng nổ cho ngày mới',
    track_count: 24,
    is_official: true,
    cover: 'aurora',
    image_url: 'aurora',
    mood_tags: ['energetic', 'workout'],
    status: 'Public',
    is_active: true,
    deleted_at: null,
  },
  {
    id: 'indie-viet',
    title: 'Indie Việt dịu êm',
    subtitle: 'AuraTune Official',
    description: 'Những câu chuyện nhỏ trên từng chuyến đi',
    track_count: 18,
    is_official: true,
    cover: 'sunset',
    image_url: 'sunset',
    mood_tags: ['travel_commute', 'chill'],
    status: 'Public',
    is_active: true,
    deleted_at: null,
  },
  // Private playlist fixture for boundary testing (must not be exposed)
  {
    id: 'private-mood-pl',
    title: 'Private Playlist',
    status: 'Private',
    is_active: true,
    deleted_at: null,
  },
];

let useInMemoryOnly = process.env.NODE_ENV === 'test';

export function setUseInMemory(value) {
  useInMemoryOnly = Boolean(value);
}

export async function loadMoodCatalog(managedMediaReady = false) {
  if (useInMemoryOnly) return indexCatalog({
    song: MOOD_SONG_CATALOG,
    playlist: MOOD_PLAYLIST_CATALOG.filter((row) => row.status === 'Public'),
  });
  return loadCatalog(managedMediaReady);
}

const MOOD_GENRES = {
  chill: ['lofi', 'chill', 'rnb', 'soulrnb'],
  energetic: ['vpop', 'pop', 'dance', 'edm', 'rock'],
  melancholy: ['indie', 'ballad', 'blues'],
  focus: ['lofi', 'chill', 'ambient', 'instrumental', 'soundtrack'],
  study_work: ['lofi', 'chill', 'ambient', 'instrumental', 'soundtrack'],
  workout: ['vpop', 'dance', 'edm', 'rock', 'hiphop'],
  late_night: ['lofi', 'indie', 'ballad', 'jazz', 'soulrnb'],
  travel_commute: ['indie', 'vpop', 'pop', 'rnb', 'soulrnb', 'soundtrack'],
};

const genreKey = (genre) => genre?.toLowerCase().replace(/[^a-z0-9]/g, '');

export function getMoodCandidates(catalog, tag, types) {
  const songs = new Map();
  for (const song of catalog.song.values()) {
    const score = Array.isArray(song.mood_tags) && song.mood_tags.length
      ? Number(song.mood_tags.includes(tag)) * 2
      : Number(MOOD_GENRES[tag].includes(genreKey(song.genre)));
    if (score > 0) songs.set(song.id, {
      type: 'song', id: song.id, score, popularity: song.total_plays || 0,
    });
  }

  const playlists = [];
  if (types.includes('playlist')) {
    for (const playlist of catalog.playlist.values()) {
      const ids = playlist.song_ids || [];
      const share = ids.length ? ids.filter((id) => songs.has(id)).length / ids.length : 0;
      const score = Array.isArray(playlist.mood_tags) && playlist.mood_tags.length
        ? Number(playlist.mood_tags.includes(tag)) * 2
        : share >= 0.5 ? share : 0;
      if (score > 0) playlists.push({
        type: 'playlist', id: playlist.id, score,
        popularity: ids.reduce((sum, id) => sum + (songs.get(id)?.popularity || 0), 0),
      });
    }
  }
  const matches = [...(types.includes('song') ? songs.values() : []), ...playlists];
  return matches.sort((a, b) => b.score - a.score || b.popularity - a.popularity || a.id.localeCompare(b.id));
}
