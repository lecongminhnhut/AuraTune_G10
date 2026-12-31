-- PA5 test data for Mai Đăng Khoa's playlist and listening-history cases.
-- Load on a disposable local stack with `start.mjs --data khoa` only.
-- Reloading restores the same test-owned playlists and personal history rows.
-- Keep the row older than 365 days out of this file; add it only in UC-070-007-01
-- so the retention test can assert the exact number removed.
--
-- Listener A history: exactly 51 rows, a same-time pair, and song 9300001 twice
-- on one day. Artist history: fixed relative dates for the 7/30-day windows,
-- including 29- and 30-second events. Song 9300063 lasts 20 seconds and has
-- two genre labels. Playlist IDs 9400101-9400106 belong only to this fixture.

BEGIN;

INSERT INTO public.songs (
  song_id, album_id, title, genre, duration, audio_url, image_url, lyrics,
  total_plays, management_artist_id, artist_preference, admin_restricted,
  deleted_at, release_date, featured_artist_id, track_number
)
VALUES (
  9300063, 9200002, 'Short Two Genre Test Track', 'lofi,ambient', 20,
  '/api/v1/songs/9300063/stream', '/images/covers/song-12.webp', NULL,
  0, NULL, 'hidden', false, NULL, DATE '2026-12-01', NULL, 6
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
  (9400102, '{{Listener A}}', 'Khoa Restricted Public', 'Contains restricted song 9300053.', 'Public', false, false),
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
SELECT 9400102, 9300053, 0, '{{Listener A}}'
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

INSERT INTO public.listening_history (user_id, song_id, played_at, duration_listened, event_id)
SELECT '{{Listener A}}',
       CASE
         WHEN n IN (1, 2) THEN 9300001
         WHEN n IN (50, 51) THEN 9300063
         ELSE 9300001 + ((n - 3) % 51)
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
SELECT '{{Artist}}', song_id, now() - age, listened_seconds,
       ('10000000-0000-4000-8000-' || lpad((200 + row_number() OVER (ORDER BY ordinal))::text, 12, '0'))::uuid
FROM (VALUES
  (1, 9300007::bigint, interval '1 day', 60),
  (2, 9300008::bigint, interval '2 days', 90),
  (3, 9300001::bigint, interval '6 days', 120),
  (4, 9300002::bigint, interval '7 days', 29),
  (5, 9300003::bigint, interval '29 days', 30),
  (6, 9300004::bigint, interval '30 days', 45),
  (7, 9300063::bigint, interval '60 days', 20)
) AS history(ordinal, song_id, age, listened_seconds)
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
