-- PA5 test data for Mai Đăng Khoa's playlist and listening-history cases.
-- Load on a disposable local stack with `start.mjs --data khoa` only.
-- Reloading restores the same test-owned playlists and personal history rows.
-- Keep the row older than 365 days out of this file; add it only in UC-070-007-01
-- so the retention test can assert the exact number removed.
--
-- Listener A history: exactly 51 rows in the last 51 hours, a same-time pair (9300011 and
-- 9300012), and song 9300001 twice. 49 rows last 60 seconds, the two rows of 9300063 less than 30.
-- Artist history: 12 rows from 1 to 60 calendar days ago for the 7/30-day windows, one of 29 and one of 30 seconds.
--   They were played at 12:00 or 13:00 in Vietnam, so the daily chart is the same whatever the hour of loading.
--   Last 7 days: 880 s, 7 counted plays, 5 songs. 30 days: 1080 s, 9 plays, 6 songs. All: 1200 s, 10 plays, 7 songs.
-- Song 9300063 lasts 20 seconds. Song 9300072 has two genre labels. 9300071 and 9300072 belong to two
-- artists of this fixture, because every playable song of the seed has the same single artist.
--
-- Playlists 9400101-9400106 belong only to this fixture. Listener A owns all but the last one:
--   9400101 private, 9300001 to 9300005        9400102 public, 9300006, restricted 9300053, 9300007, 9300008
--   9400103 collaborative with B, two songs    9400104 private, empty
--   9400105 private, 9300001 to 9300051        9400106 public, owned by Listener B, 9300007

BEGIN;

-- Normally made by test-audio.sql. This is for a database that was prepared without that file.
CREATE SCHEMA IF NOT EXISTS pa5_local;
CREATE TABLE IF NOT EXISTS pa5_local.seed_totals AS SELECT song_id, total_plays FROM public.songs;

INSERT INTO public.artists (artist_id, name) VALUES
  (9100011, 'Khoa Artist Two'), (9100012, 'Khoa Artist Three')
ON CONFLICT (artist_id) DO NOTHING;
INSERT INTO public.albums (album_id, artist_id, title, release_date) VALUES
  (9200021, 9100011, 'Khoa Album Two', '2025-03-01'),
  (9200022, 9100012, 'Khoa Album Three', '2025-03-01'),
  (9200023, 9100001, 'Khoa Short Single', '2025-01-05')
ON CONFLICT (album_id) DO NOTHING;
INSERT INTO public.songs (song_id, album_id, title, genre, duration, audio_url, total_plays, release_date, track_number) VALUES
  (9300071, 9200021, 'Khoa Track Two', 'pop', 180, '/api/v1/songs/9300071/stream', 0, '2025-03-01', 1),
  (9300072, 9200022, 'Khoa Two Genre Track', 'lofi,ambient', 180, '/api/v1/songs/9300072/stream', 0, '2025-03-01', 1)
ON CONFLICT (song_id) DO NOTHING;
INSERT INTO public.artist_song_credits (artist_id, song_id) VALUES (9100011, 9300071), (9100012, 9300072)
ON CONFLICT DO NOTHING;

INSERT INTO public.songs (
  song_id, album_id, title, genre, duration, audio_url, image_url, lyrics,
  total_plays, management_artist_id, artist_preference, admin_restricted,
  deleted_at, release_date, featured_artist_id, track_number
)
VALUES (
  9300063, 9200023, 'Short Two Genre Test Track', 'lofi,ambient', 20,
  '/api/v1/songs/9300063/stream', '/images/covers/song-12.webp', NULL,
  0, NULL, 'hidden', false, NULL, DATE '2025-01-05', NULL, 1
)
ON CONFLICT (song_id) DO UPDATE SET
  album_id = EXCLUDED.album_id,
  title = EXCLUDED.title,
  genre = EXCLUDED.genre,
  duration = EXCLUDED.duration,
  audio_url = EXCLUDED.audio_url,
  image_url = EXCLUDED.image_url,
  lyrics = EXCLUDED.lyrics,
  management_artist_id = EXCLUDED.management_artist_id,
  artist_preference = EXCLUDED.artist_preference,
  admin_restricted = EXCLUDED.admin_restricted,
  deleted_at = EXCLUDED.deleted_at,
  release_date = EXCLUDED.release_date,
  featured_artist_id = EXCLUDED.featured_artist_id,
  track_number = EXCLUDED.track_number;

INSERT INTO public.artist_song_credits (artist_id, song_id)
SELECT artist_id, 9300063
FROM public.artists
WHERE user_id = '{{Artist}}'
ON CONFLICT (artist_id, song_id) DO NOTHING;

DELETE FROM public.playlist_invitations
WHERE playlist_id BETWEEN 9400101 AND 9400106;
DELETE FROM public.playlist_shared_users
WHERE playlist_id BETWEEN 9400101 AND 9400106;
DELETE FROM public.playlist_songs
WHERE playlist_id BETWEEN 9400101 AND 9400106;
DELETE FROM public.playlist_bookmarks
WHERE playlist_id BETWEEN 9400101 AND 9400106;

INSERT INTO public.playlists (
  playlist_id, user_id_creator, name, description, status,
  is_official, is_collaborative
)
VALUES
  (9400101, '{{Listener A}}', 'Khoa Private Five', 'Five playable songs for private playlist cases.', 'Private', false, false),
  (9400102, '{{Listener A}}', 'Khoa Restricted Public', 'Three playable songs around restricted song 9300053.', 'Public', false, false),
  (9400103, '{{Listener A}}', 'Khoa Shared With B', 'Collaborative playlist for Listener A and Listener B.', 'Public', false, true),
  (9400104, '{{Listener A}}', 'Khoa Empty Playlist', 'Empty playlist for empty-state cases.', 'Private', false, false),
  (9400105, '{{Listener A}}', 'Khoa Fifty One Songs', 'All 51 playable tracks from album 9200001.', 'Private', false, false),
  (9400106, '{{Listener B}}', 'B Public For A', 'Public playlist for Listener A bookmark cases.', 'Public', false, false)
ON CONFLICT (playlist_id) DO UPDATE SET
  user_id_creator = EXCLUDED.user_id_creator,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  status = EXCLUDED.status,
  is_official = EXCLUDED.is_official,
  is_collaborative = EXCLUDED.is_collaborative;

INSERT INTO public.playlist_songs (playlist_id, song_id, sort_order, added_by_user_id)
SELECT 9400101, song_id, row_number() OVER (ORDER BY song_id) - 1, '{{Listener A}}'
FROM public.songs
WHERE song_id BETWEEN 9300001 AND 9300005
UNION ALL
SELECT 9400102, song_id, position, '{{Listener A}}'
FROM (VALUES (9300006::bigint, 0), (9300053::bigint, 1), (9300007::bigint, 2), (9300008::bigint, 3)) AS mixed(song_id, position)
UNION ALL
SELECT 9400103, song_id, row_number() OVER (ORDER BY song_id) - 1,
       CASE WHEN song_id = 9300008 THEN '{{Listener B}}' ELSE '{{Listener A}}' END
FROM (VALUES (9300005::bigint), (9300008::bigint)) AS shared(song_id)
UNION ALL
SELECT 9400105, song_id, row_number() OVER (ORDER BY song_id) - 1, '{{Listener A}}'
FROM public.songs
WHERE song_id BETWEEN 9300001 AND 9300051
UNION ALL
SELECT 9400106, 9300007, 0, '{{Listener B}}'
ON CONFLICT (playlist_id, song_id) DO NOTHING;

INSERT INTO public.playlist_shared_users (playlist_id, shared_with_user_id)
VALUES (9400103, '{{Listener B}}')
ON CONFLICT (playlist_id, shared_with_user_id) DO NOTHING;

DELETE FROM public.public_play_events
WHERE event_id IN (
  SELECT event_id
  FROM public.listening_history
  WHERE user_id IN ('{{Listener A}}', '{{Artist}}')
);
DELETE FROM public.listening_history
WHERE user_id IN ('{{Listener A}}', '{{Artist}}');

-- The fixed event IDs below may stay in the public ledger after a case has cleared the history of A.
-- A trigger adds every play to songs.total_plays and nothing takes one away, so the totals start from the seed again.
DELETE FROM public.public_play_events WHERE event_id::text LIKE '10000000-0000-4000-8000-%';
UPDATE public.songs AS song SET total_plays = seed.total_plays
FROM pa5_local.seed_totals AS seed WHERE seed.song_id = song.song_id;
UPDATE public.songs SET total_plays = 0 WHERE song_id IN (9300063, 9300071, 9300072);

INSERT INTO public.listening_history (user_id, song_id, played_at, duration_listened, event_id)
SELECT '{{Listener A}}',
       CASE
         WHEN n IN (1, 2) THEN 9300001
         WHEN n IN (50, 51) THEN 9300063
         ELSE 9300001 + ((n - 2) % 51)
       END,
       CASE
         WHEN n IN (12, 13) THEN now() - interval '12 hours'
         ELSE now() - n * interval '1 hour'
       END,
       CASE WHEN n = 50 THEN 18 WHEN n = 51 THEN 17 ELSE 60 END,
       ('10000000-0000-4000-8000-' || lpad((100 + n)::text, 12, '0'))::uuid
FROM generate_series(1, 51) AS n
ON CONFLICT (user_id, event_id) DO UPDATE SET
  song_id = EXCLUDED.song_id,
  played_at = EXCLUDED.played_at,
  duration_listened = EXCLUDED.duration_listened;

INSERT INTO public.listening_history (user_id, song_id, played_at, duration_listened, event_id)
SELECT '{{Artist}}', song_id,
       ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - days_ago + clock) AT TIME ZONE 'Asia/Ho_Chi_Minh', listened_seconds,
       ('10000000-0000-4000-8000-' || lpad((200 + row_number() OVER (ORDER BY ordinal))::text, 12, '0'))::uuid
FROM (VALUES
  (1, 9300007::bigint, 1, time '12:00', 60),
  (2, 9300008::bigint, 2, time '12:00', 90),
  (3, 9300071::bigint, 3, time '13:00', 170),
  (4, 9300071::bigint, 3, time '12:00', 170),
  (5, 9300072::bigint, 4, time '13:00', 135),
  (6, 9300072::bigint, 4, time '12:00', 135),
  (7, 9300001::bigint, 6, time '13:00', 120),
  (8, 9300002::bigint, 6, time '12:00', 29),
  (9, 9300071::bigint, 28, time '12:00', 170),
  (10, 9300003::bigint, 29, time '12:00', 30),
  (11, 9300004::bigint, 31, time '12:00', 120),
  (12, 9300063::bigint, 60, time '12:00', 20)
) AS history(ordinal, song_id, days_ago, clock, listened_seconds)
ON CONFLICT (user_id, event_id) DO UPDATE SET
  song_id = EXCLUDED.song_id,
  played_at = EXCLUDED.played_at,
  duration_listened = EXCLUDED.duration_listened;

SELECT setval(pg_get_serial_sequence('public.songs', 'song_id'),
              GREATEST((SELECT max(song_id) FROM public.songs), 1), true);
SELECT setval(pg_get_serial_sequence('public.playlists', 'playlist_id'),
              GREATEST((SELECT max(playlist_id) FROM public.playlists), 1), true);
SELECT setval(pg_get_serial_sequence('public.listening_history', 'history_id'),
              GREATEST((SELECT max(history_id) FROM public.listening_history), 1), true);

COMMIT;
