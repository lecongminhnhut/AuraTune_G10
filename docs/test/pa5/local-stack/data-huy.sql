-- PA5 test data for Nguyễn Thanh Huy's cases (groups 020, 040 and 050) on the local stack.
-- Loaded by `start.mjs --data huy` after the seed and the accounts. Disposable databases only.
-- Loading it again gives the same state: start.mjs loads it twice and compares. It replaces the whole play ledger,
-- also the plays of the tester, and changes lyrics and play totals, so never use it for SC-001.
--
-- Names in docs/test/pa5/cases/huy.md and the records behind them:
--   T1 to T51   songs 9300001 to 9300051, in the 51-song album 9200001
--   X           song 9300053, restricted
--   T2          lasts 120 seconds and has synced lyrics (UC-040-001, UC-040-003)
--   UC-040-005  T1 has synced lines at 0, 10 and 25 seconds
--   LT          song 9300003 (also T3), plain lyrics without times
--   KL          song 9300004 (also T4), no lyrics
--   Album P     9200006, songs P1 = 9300101, PX = 9300102 (hidden from listeners), P3 = 9300103
--   Album Q     9200007, songs 9300104 and 9300105
--   Album R     9200008, songs 9300106 and 9300107
--   Empty album 9200003, album without a playable song 9200004
--   Playlists   9400011 with T1 to T51, 9400012 with X only, 9400013 with X, T6 and T7
--   History     A, newest first: T2, T1, T2, X, T3, T4, T5. B: none
--   Charts      Day: T1. Week: T2 first, T30 and T31 equal. Month: T3 first. Older than a month: T4.
--               Periods are the last 1, 7 and 30 days, so load this file again each day.
BEGIN;

-- Normally made by test-audio.sql. This is for a database that was prepared without that file.
CREATE SCHEMA IF NOT EXISTS pa5_local;
CREATE TABLE IF NOT EXISTS pa5_local.seed_totals AS SELECT song_id, total_plays FROM public.songs;

UPDATE public.songs SET title = 'Mưa đêm trên phố', duration = 120,
  lyrics = E'[00:00.00]Mưa rơi trên mái hiên\n[00:30.00]Đèn đường soi lối nhỏ\n[01:00.00]Phố khuya im tiếng xe\n[01:30.00]Sáng mai trời sẽ trong'
WHERE song_id = 9300002;
UPDATE public.songs SET lyrics = E'[00:00.00]Đèn phòng vừa bật sáng\n[00:10.00]Trang vở mở ra từ từ\n[00:25.00]Mưa ngoài hiên đã tạnh'
WHERE song_id = 9300001;

INSERT INTO public.albums (album_id, artist_id, title, release_date, artist_profile_public) VALUES
  (9200006, 9100001, 'Album P', '2026-12-20', true), (9200007, 9100001, 'Album Q', '2026-12-12', true), (9200008, 9100001, 'Album R', '2026-12-05', true)
ON CONFLICT (album_id) DO NOTHING;
INSERT INTO public.songs (song_id, album_id, title, genre, duration, audio_url, total_plays, admin_restricted, release_date, track_number)
SELECT id, album, title, 'pop', length, '/api/v1/songs/' || id || '/stream', 0, id = 9300102, released::date, track FROM (VALUES
  (9300101, 9200006, 'Bài mở đầu P', 150, '2026-12-20', 1), (9300102, 9200006, 'Bài bị ẩn P', 150, '2026-12-20', 2), (9300103, 9200006, 'Bài kết P', 140, '2026-12-20', 3),
  (9300104, 9200007, 'Bài một Q', 130, '2026-12-12', 1), (9300105, 9200007, 'Bài hai Q', 135, '2026-12-12', 2),
  (9300106, 9200008, 'Bài một R', 145, '2026-12-05', 1), (9300107, 9200008, 'Bài hai R', 125, '2026-12-05', 2)) AS new (id, album, title, length, released, track)
ON CONFLICT (song_id) DO NOTHING;
INSERT INTO public.artist_song_credits (artist_id, song_id) SELECT 9100001, id FROM generate_series(9300101, 9300107) AS id ON CONFLICT DO NOTHING;
-- The seed points to a host that does not exist. These covers are part of the frontend.
UPDATE public.albums SET image_url = '/images/covers/album-' || (album_id % 4 + 1) || '.webp' WHERE album_id BETWEEN 9200001 AND 9200008;
UPDATE public.songs SET image_url = '/images/covers/song-' || (song_id % 17 + 1) || '.webp' WHERE song_id BETWEEN 9300001 AND 9300107;

INSERT INTO public.playlists (playlist_id, user_id_creator, name, status, is_official) VALUES
  (9400011, '{{Admin}}', 'Tuyển tập Dài', 'Public', true), (9400012, '{{Admin}}', 'Tuyển tập Ẩn', 'Public', true), (9400013, '{{Admin}}', 'Tuyển tập Lẫn', 'Public', true)
ON CONFLICT (playlist_id) DO NOTHING;
INSERT INTO public.playlist_songs (playlist_id, song_id, sort_order, added_by_user_id)
SELECT 9400011, 9300000 + n, n - 1, '{{Admin}}' FROM generate_series(1, 51) AS n
UNION ALL VALUES (9400012, 9300053, 0, '{{Admin}}'), (9400013, 9300053, 0, '{{Admin}}'), (9400013, 9300006, 1, '{{Admin}}'), (9400013, 9300007, 2, '{{Admin}}')
ON CONFLICT (playlist_id, song_id) DO NOTHING;

DELETE FROM public.listening_history WHERE user_id IN ('{{Listener A}}', '{{Listener B}}');
INSERT INTO public.listening_history (user_id, song_id, played_at, duration_listened, event_id)
SELECT '{{Listener A}}', song, now() - hours * interval '1 hour', 60, gen_random_uuid()
FROM (VALUES (9300002, 1), (9300001, 2), (9300002, 3), (9300053, 4), (9300003, 5), (9300004, 6), (9300005, 7)) AS play (song, hours);

-- The chart ledger replaces the plays that the history above has just recorded. The totals go back to the seed and
-- the trigger adds the plays below, so total_plays = seed + the plays in this file after every load.
DELETE FROM public.public_play_events;
UPDATE public.songs AS song SET total_plays = seed.total_plays FROM pa5_local.seed_totals AS seed WHERE seed.song_id = song.song_id;
UPDATE public.songs SET total_plays = 0 WHERE song_id BETWEEN 9300101 AND 9300107;
INSERT INTO public.public_play_events (event_id, song_id, played_at, listener_id)
SELECT gen_random_uuid(), song, now() - hours * interval '1 hour', '{{Listener B}}'
FROM (VALUES (9300001, 2, 5), (9300002, 48, 9), (9300030, 50, 4), (9300031, 50, 4), (9300003, 480, 20), (9300004, 1440, 40)) AS play (song, hours, times),
  generate_series(1, times)
UNION ALL SELECT gen_random_uuid(), 9300000 + n, now() - interval '52 hours', '{{Listener B}}' FROM generate_series(5, 25) AS n;

-- Two pages of comments on T1, none on T2, two on T3. Newest first in the application.
DELETE FROM public.song_comments WHERE song_id IN (9300001, 9300002, 9300003);
INSERT INTO public.song_comments (song_id, user_id, content, created_at)
SELECT 9300001, CASE WHEN n % 2 = 0 THEN '{{Listener A}}' ELSE '{{Listener B}}' END, 'Bình luận thử số ' || n, now() - (61 - n) * interval '1 minute' FROM generate_series(1, 60) AS n
UNION ALL SELECT 9300003, '{{Listener B}}', 'Bình luận của T3 số ' || n, now() - (3 - n) * interval '1 minute' FROM generate_series(1, 2) AS n;

COMMIT;
