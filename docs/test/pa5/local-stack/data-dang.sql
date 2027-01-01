-- PA5 test data for Nguyễn Khánh Đăng's cases (groups 030 and 080) on the local stack.
-- Loaded by `start.mjs --data dang`. Loading it again gives the same state. Disposable databases only.
-- Use it for the cases below. Run the other cases and SC-001 on a database without it, because the new songs
-- also enter the vector index.
--
--   030-002-03  9300202 (plain lyrics) and 9300203 (LRC) share the line "Bướm đậu nhành bưởi trổ bông"
--   030-002-07  9300211 to 9300235 and the restricted song 9300053 share the line "Thuyền thúng chòng chành kéo lưới"
--   081-FR-003  album 9200011 has exactly one song, 9300201
--
-- No word of these lines occurs in the lyrics of the seed, so no other song matches them.
-- The new songs are from 2025 and have no plays, so the first results of 030-001-05 and the 56 songs of 030-001-08 stay.
BEGIN;

INSERT INTO public.albums (album_id, artist_id, title, release_date, artist_profile_public) VALUES
  (9200011, 9100001, 'Một Mình Một Đĩa', '2025-02-01', true), (9200012, 9100001, 'Tuyển Lời Thử Nghiệm', '2025-01-10', true)
ON CONFLICT (album_id) DO NOTHING;

INSERT INTO public.songs (song_id, album_id, title, genre, duration, audio_url, lyrics, total_plays, release_date, track_number)
SELECT id, album, title, 'pop', length, '/api/v1/songs/' || id || '/stream', words, 0, released::date, track FROM (
  VALUES (9300201, 9200011, 'Một Mình Một Đĩa', 160, NULL, '2025-02-01', 1),
    (9300202, 9200012, 'Nhành Bưởi Bản Đọc', 170, E'Bướm đậu nhành bưởi trổ bông\nBếp củi nướng bắp nếp dẻo', '2025-01-10', 1),
    (9300203, 9200012, 'Nhành Bưởi Bản Hát', 175, E'[00:05.00]Bướm đậu nhành bưởi trổ bông\n[00:12.00]Bếp củi nướng bắp nếp dẻo', '2025-01-10', 2)
  UNION ALL SELECT 9300210 + n, 9200012, 'Thuyền Thúng ' || lpad(n::text, 2, '0'), 150 + n, 'Thuyền thúng chòng chành kéo lưới', '2025-01-10', n + 2
    FROM generate_series(1, 25) AS n) AS new (id, album, title, length, words, released, track)
ON CONFLICT (song_id) DO NOTHING;
INSERT INTO public.artist_song_credits (artist_id, song_id)
SELECT 9100001, song_id FROM public.songs WHERE album_id IN (9200011, 9200012) ON CONFLICT DO NOTHING;

UPDATE public.songs SET lyrics = 'Thuyền thúng chòng chành kéo lưới' WHERE song_id = 9300053;

COMMIT;
