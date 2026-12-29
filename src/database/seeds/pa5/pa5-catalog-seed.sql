-- Disposable, idempotent PA5-11 synthetic test catalog seed (PII-free, no secrets).
-- For isolated local PGlite / PostgreSQL test databases ONLY.
-- Do NOT execute on the shared Supabase project without team approval.
-- Requires the canonical PA5-11 migration chain through 030_playlist_save_with_songs.sql.

BEGIN;

-- 1. Test personas (aliases only, no passwords, no real emails).
--    Keep id = user_id so FK targets on users(id) and users(user_id) stay aligned.
INSERT INTO public.users (id, user_id, email, name, display_name, role, has_local_password, is_banned)
VALUES
  ('pa5-listener-a',    'pa5-listener-a',    'listener-a@fixture.invalid',    'PA5 Listener A',    'Listener A',    'user',   false, false),
  ('pa5-listener-b',    'pa5-listener-b',    'listener-b@fixture.invalid',    'PA5 Listener B',    'Listener B',    'user',   false, false),
  ('pa5-artist-public', 'pa5-artist-public', 'artist-public@fixture.invalid', 'PA5 Public Artist', 'Artist Public Account', 'artist', false, false),
  ('pa5-artist-hidden', 'pa5-artist-hidden', 'artist-hidden@fixture.invalid', 'PA5 Hidden Artist', 'Artist Hidden Account', 'artist', false, false),
  ('pa5-admin-demo',    'pa5-admin-demo',    'admin-demo@fixture.invalid',    'PA5 Admin Demo',    'Admin Demo',    'admin',  false, false),
  ('pa5-lockout-demo',  'pa5-lockout-demo',  'lockout-demo@fixture.invalid',  'PA5 Lockout Demo',  'Lockout Demo',  'user',   false, false),
  ('pa5-banned-demo',   'pa5-banned-demo',   'banned-demo@fixture.invalid',   'PA5 Banned Demo',   'Banned Demo',   'artist', false, true)
ON CONFLICT (user_id) DO UPDATE SET
  id = EXCLUDED.id,
  email = EXCLUDED.email,
  name = EXCLUDED.name,
  display_name = EXCLUDED.display_name,
  role = EXCLUDED.role,
  is_banned = EXCLUDED.is_banned;

-- 2. Artists covering public, hidden, legacy-unreviewed (NULL), and banned-linked controls.
INSERT INTO public.artists (artist_id, user_id, name, biography, image_url, artist_visibility)
VALUES
  (9100001, 'pa5-artist-public', 'AuraTune Public Artist',     'Synthetic public artist for PA5 tests.', 'https://media.fixture.invalid/pa5/artists/9100001.jpg', 'public'),
  (9100002, 'pa5-artist-hidden', 'AuraTune Hidden Artist',     'Synthetic hidden artist control.',       NULL, 'hidden'),
  (9100003, NULL,                'AuraTune Unreviewed Artist', NULL,                                     NULL, NULL),
  (9100004, 'pa5-banned-demo',   'AuraTune Banned Artist',     'Linked to a banned account.',            NULL, 'hidden')
ON CONFLICT (artist_id) DO UPDATE SET
  user_id = EXCLUDED.user_id,
  name = EXCLUDED.name,
  biography = EXCLUDED.biography,
  image_url = EXCLUDED.image_url,
  artist_visibility = EXCLUDED.artist_visibility;

-- 3. Albums covering 50/51 queue boundary, ordered mixed controls, empty, unavailable-only, and hidden artist.
INSERT INTO public.albums (album_id, artist_id, title, release_date, image_url, artist_profile_public)
VALUES
  (9200001, 9100001, 'Focus Beats 51',       '2026-01-15', 'https://media.fixture.invalid/pa5/albums/9200001.jpg', true),
  (9200002, 9100001, 'Rainy Window Mixed',   '2026-02-20', 'https://media.fixture.invalid/pa5/albums/9200002.jpg', true),
  (9200003, 9100001, 'Empty Release',        '2026-03-01', NULL, true),
  (9200004, 9100001, 'Unavailable Only',     '2026-03-10', NULL, true),
  (9200005, 9100002, 'Hidden Artist Album',  '2026-03-15', NULL, false)
ON CONFLICT (album_id) DO UPDATE SET
  artist_id = EXCLUDED.artist_id,
  title = EXCLUDED.title,
  release_date = EXCLUDED.release_date,
  image_url = EXCLUDED.image_url,
  artist_profile_public = EXCLUDED.artist_profile_public;

-- 4a. 51 playable tracks in album 9200001 (Focus Beats 51) for exact 50/51 queue boundary.
--     Covers diverse genres/moods, duration <180s / mid / >270s, Vietnamese/English lyrics, and tie-break plays.
WITH catalog_51(n, title, genre, duration, plays, lyrics) AS (
  VALUES
    ( 1, 'Quiet Study Pulse 01',       'lofi',    155,  100, NULL),
    ( 2, 'Soft Desk Lamp 02',          'lofi',    168,  100, NULL),
    ( 3, 'Morning Sprint 03',          'workout', 175, 5000, 'Run faster feel the rhythm rise today'),
    ( 4, 'Late Night Code 04',         'chill',   204,  850, NULL),
    ( 5, 'Paper Planes Ballad 05',     'ballad',  248,  720, 'Em gửi lại câu hát dịu dàng dưới hiên mưa'),
    ( 6, 'Deep Focus Drift 06',        'ambient', 295,  410, NULL),
    ( 7, 'Neon Gym Surge 07',          'edm',     186, 2100, 'Jump higher push the tempo through the night'),
    ( 8, 'Autumn Cafe Indie 08',       'indie',   232,  640, 'Mùa thu đi qua phố vắng se lạnh'),
    ( 9, 'Midnight Tea 09',            'lofi',    190,  310, NULL),
    (10, 'Sunrise Pop Walk 10',        'pop',     215, 1300, 'Bright sky smiling morning light'),
    (11, 'Slow Rain Piano 11',         'ambient', 280,  290, NULL),
    (12, 'City Lights RnB 12',         'rnb',     224,  540, 'Ánh đèn thành phố trôi qua ô cửa nhỏ'),
    (13, 'Calm Breath Focus 13',       'chill',   172,  430, NULL),
    (14, 'Cardio Fire 14',             'workout', 162, 1800, 'Keep moving faster beat never stops'),
    (15, 'Windowpane Tears 15',        'ballad',  261,  920, 'Giọt mưa khẽ rơi trên khung cửa cũ'),
    (16, 'Library Hum 16',             'lofi',    198,  260, NULL),
    (17, 'Summer Breeze Pop 17',       'pop',     202, 1100, 'Golden afternoon dancing by the sea'),
    (18, 'Foggy Harbor 18',            'indie',   254,  480, 'Chiều sương buông lơi bên bến vắng'),
    (19, 'Bassline Boost 19',          'edm',     179, 1550, 'Turn up the bassline feel the energy'),
    (20, 'Velvet Dusk RnB 20',         'rnb',     238,  370, 'Đêm dịu êm chỉ còn hơi thở nhẹ'),
    (21, 'Notebook Sketches 21',       'lofi',    165,  215, NULL),
    (22, 'Starlight Lullaby 22',       'ambient', 300,  190, NULL),
    (23, 'Trackday Energy 23',         'workout', 170, 1420, 'Full speed ahead strong heart pounding'),
    (24, 'Cloudy Balcony 24',          'chill',   212,  330, NULL),
    (25, 'Lonely Streetlamp 25',       'ballad',  276,  880, 'Đèn khuya cô đơn soi bước chân về'),
    (26, 'Acoustic Warmth 26',         'indie',   229,  510, 'Tiếng đàn mộc ấm áp giữa chiều mưa'),
    (27, 'Festival Drop 27',           'edm',     194, 1980, 'Hands up celebrating under neon skies'),
    (28, 'Rooftop Glow 28',            'pop',     208,  790, 'City rooftop glowing soft and happy'),
    (29, 'Silk Horizon 29',            'rnb',     235,  460, 'Mây hồng trôi chậm nơi chân trời'),
    (30, 'Focus Rain 30',              'lofi',    182,  610, NULL),
    (31, 'Warm Vinyl 31',              'lofi',    195,  305, NULL),
    (32, 'Power Climb 32',             'workout', 169, 1240, 'Stronger every step climb higher now'),
    (33, 'Still Water 33',             'ambient', 289,  220, NULL),
    (34, 'Harbor Breeze 34',           'chill',   217,  390, NULL),
    (35, 'Faded Letters 35',           'ballad',  258,  670, 'Trang thư cũ còn vương mùi kỷ niệm'),
    (36, 'Greenway Bike 36',           'indie',   221,  455, 'Đạp xe qua hàng cây xanh gió mát'),
    (37, 'Pulse Runner 37',            'edm',     174, 1660, 'Electric pulse running into sunrise'),
    (38, 'Weekend Joy 38',             'pop',     201,  940, 'Fresh coffee laughter bright new day'),
    (39, 'Amber Evening 39',           'rnb',     242,  415, 'Hoàng hôn màu hổ phách trên phố'),
    (40, 'Silent Desk 40',             'lofi',    176,  280, NULL),
    (41, 'Deep Drift 41',              'ambient', 310,  175, NULL),
    (42, 'Interval Sprint 42',         'workout', 158, 1380, 'Sprint hard breathe out finish strong'),
    (43, 'Gentle Clouds 43',           'chill',   209,  350, NULL),
    (44, 'Empty Platform 44',          'ballad',  264,  760, 'Sân ga lặng im chuyến tàu rời bến'),
    (45, 'Old Bookstore 45',           'indie',   236,  495, 'Góc tiệm sách cũ nghe tiếng lá rơi'),
    (46, 'Kinetic Beat 46',            'edm',     183, 1490, 'Kinetic beat lifting every crowd'),
    (47, 'Daydream Pop 47',            'pop',     206,  830, 'Daydreaming softly under sunny clouds'),
    (48, 'Late Soul 48',               'rnb',     244,  385, 'Giai điệu trầm lắng khi đêm dần sâu'),
    (49, 'Pencil & Rain 49',           'lofi',    188,  295, NULL),
    (50, 'Moonlit Calm 50',            'ambient', 292,  205, NULL),
    (51, 'Fifty First Track 51',       'chill',   211,  600, 'Final focus track crossing the queue boundary')
)
INSERT INTO public.songs (
  song_id, album_id, title, genre, duration, audio_url, image_url, lyrics,
  total_plays, management_artist_id, artist_preference, admin_restricted, deleted_at,
  release_date, featured_artist_id, track_number
)
SELECT
  9300000 + n,
  9200001,
  title,
  genre,
  duration,
  'https://media.fixture.invalid/pa5/songs/' || (9300000 + n) || '.mp3',
  'https://media.fixture.invalid/pa5/albums/9200001.jpg',
  lyrics,
  plays,
  NULL,
  'hidden',
  false,
  NULL,
  DATE '2026-01-15',
  NULL,
  n
FROM catalog_51
ON CONFLICT (song_id) DO UPDATE SET
  album_id = EXCLUDED.album_id,
  title = EXCLUDED.title,
  genre = EXCLUDED.genre,
  duration = EXCLUDED.duration,
  audio_url = EXCLUDED.audio_url,
  image_url = EXCLUDED.image_url,
  lyrics = EXCLUDED.lyrics,
  total_plays = EXCLUDED.total_plays,
  management_artist_id = EXCLUDED.management_artist_id,
  artist_preference = EXCLUDED.artist_preference,
  admin_restricted = EXCLUDED.admin_restricted,
  deleted_at = EXCLUDED.deleted_at,
  release_date = EXCLUDED.release_date,
  featured_artist_id = EXCLUDED.featured_artist_id,
  track_number = EXCLUDED.track_number;

-- 4b. Mixed album 9200002 (ordered, hidden/restricted/deleted controls, LRC, low-overlap lyrics, NULL track_number)
--     plus unavailable-only album 9200004 and hidden-artist album 9200005 (including mismatched label control).
INSERT INTO public.songs (
  song_id, album_id, title, genre, duration, audio_url, image_url, lyrics,
  total_plays, management_artist_id, artist_preference, admin_restricted, deleted_at,
  release_date, featured_artist_id, track_number
)
VALUES
  (9300052, 9200002, 'Rainy Window Low Overlap',  'ballad',  210, 'https://media.fixture.invalid/pa5/songs/9300052.mp3', 'https://media.fixture.invalid/pa5/albums/9200002.jpg', 'Thành phố ngủ chỉ còn tiếng mưa rơi bên khung cửa', 450, 9100001, 'active', false, NULL, '2026-02-20', NULL, 1),
  (9300053, 9200002, 'Restricted Track Control',  'ballad',  195, 'https://media.fixture.invalid/pa5/songs/9300053.mp3', NULL, 'Restricted lyric control row', 300, 9100001, 'active', true,  NULL, '2026-02-20', NULL, 2),
  (9300054, 9200002, 'Synced LRC Rain',           'indie',   225, 'https://media.fixture.invalid/pa5/songs/9300054.mp3', 'https://media.fixture.invalid/pa5/albums/9200002.jpg', E'[00:05.00]Ly cà phê nguội bên khung cửa\n[00:12.50]Ngoài kia mưa rơi rất nhẹ', 620, 9100001, 'active', false, NULL, '2026-02-20', NULL, 3),
  (9300055, 9200002, 'Artist Hidden Track',       'indie',   200, 'https://media.fixture.invalid/pa5/songs/9300055.mp3', NULL, 'Hidden by artist preference', 150, 9100001, 'hidden', false, NULL, '2026-02-20', NULL, 4),
  (9300056, 9200002, 'Soft Deleted Track',        'chill',   180, 'https://media.fixture.invalid/pa5/songs/9300056.mp3', NULL, 'Soft deleted control row', 90,  9100001, 'active', false, '2026-12-20T00:00:00Z', '2026-02-20', NULL, 5),
  (9300057, 9200002, 'Sparse Metadata Track A',   'lofi',    175, 'https://media.fixture.invalid/pa5/songs/9300057.mp3', NULL, NULL, 0,    NULL,    'hidden', false, NULL, '2026-02-20', NULL,    NULL),
  (9300058, 9200002, 'Sparse Metadata Track B',   'lofi',    185, 'https://media.fixture.invalid/pa5/songs/9300058.mp3', NULL, NULL, NULL, NULL,    'hidden', false, NULL, '2026-02-20', 9100001, NULL),
  (9300059, 9200004, 'Unavailable Restricted 1',  'pop',     200, 'https://media.fixture.invalid/pa5/songs/9300059.mp3', NULL, NULL, 10,   9100001, 'active', true,  NULL, '2026-03-10', NULL, 1),
  (9300060, 9200004, 'Unavailable Hidden 2',      'pop',     205, 'https://media.fixture.invalid/pa5/songs/9300060.mp3', NULL, NULL, 20,   9100001, 'hidden', false, NULL, '2026-03-10', NULL, 2),
  (9300061, 9200005, 'Hidden Artist Managed',     'ballad',  215, 'https://media.fixture.invalid/pa5/songs/9300061.mp3', NULL, 'Managed by hidden artist profile', 40, 9100002, 'active', false, NULL, '2026-03-15', NULL, 1),
  (9300062, 9200005, 'Quiet Rain Study',          'workout', 220, 'https://media.fixture.invalid/pa5/songs/9300062.mp3', NULL, NULL, 55, NULL, 'hidden', false, NULL, '2026-03-15', NULL, 2)
ON CONFLICT (song_id) DO UPDATE SET
  album_id = EXCLUDED.album_id,
  title = EXCLUDED.title,
  genre = EXCLUDED.genre,
  duration = EXCLUDED.duration,
  audio_url = EXCLUDED.audio_url,
  image_url = EXCLUDED.image_url,
  lyrics = EXCLUDED.lyrics,
  total_plays = EXCLUDED.total_plays,
  management_artist_id = EXCLUDED.management_artist_id,
  artist_preference = EXCLUDED.artist_preference,
  admin_restricted = EXCLUDED.admin_restricted,
  deleted_at = EXCLUDED.deleted_at,
  release_date = EXCLUDED.release_date,
  featured_artist_id = EXCLUDED.featured_artist_id,
  track_number = EXCLUDED.track_number;

-- 5. Artist credits (verifies 023 returns artists.name rather than users.display_name).
INSERT INTO public.artist_song_credits (artist_id, song_id)
SELECT 9100001, song_id FROM public.songs WHERE album_id IN (9200001, 9200002, 9200004)
ON CONFLICT (artist_id, song_id) DO NOTHING;

INSERT INTO public.artist_song_credits (artist_id, song_id)
VALUES (9100002, 9300061)
ON CONFLICT (artist_id, song_id) DO NOTHING;

-- 6. Playlists covering Public/Official, Private, and Shared states.
INSERT INTO public.playlists (playlist_id, user_id_creator, name, description, status, is_official, is_collaborative)
VALUES
  (9400001, 'pa5-admin-demo', 'PA5 Public Study Mix',  'Public official fixture playlist.', 'Public',  true,  false),
  (9400002, 'pa5-listener-a', 'PA5 Private Draft',     'Private playlist for Listener A.',  'Private', false, false),
  (9400003, 'pa5-listener-a', 'PA5 Shared Collab',     'Shared playlist A -> B.',           'Shared',  false, true)
ON CONFLICT (playlist_id) DO UPDATE SET
  user_id_creator = EXCLUDED.user_id_creator,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  status = EXCLUDED.status,
  is_official = EXCLUDED.is_official,
  is_collaborative = EXCLUDED.is_collaborative;

INSERT INTO public.playlist_songs (playlist_id, song_id, sort_order, added_by_user_id)
VALUES
  (9400001, 9300001, 0, 'pa5-admin-demo'),
  (9400001, 9300004, 1, 'pa5-admin-demo'),
  (9400002, 9300052, 0, 'pa5-listener-a'),
  (9400003, 9300005, 0, 'pa5-listener-a'),
  (9400003, 9300008, 1, 'pa5-listener-b')
ON CONFLICT (playlist_id, song_id) DO NOTHING;

INSERT INTO public.playlist_shared_users (playlist_id, shared_with_user_id)
VALUES (9400003, 'pa5-listener-b')
ON CONFLICT (playlist_id, shared_with_user_id) DO NOTHING;

-- 7. Saved album (only Listener A saves 9200001), artist follow, listening history, and comments.
INSERT INTO public.user_saved_albums (user_id, album_id)
VALUES ('pa5-listener-a', '9200001')
ON CONFLICT (user_id, album_id) DO NOTHING;

INSERT INTO public.user_follows_artist (user_id, artist_id)
VALUES ('pa5-listener-a', 9100001)
ON CONFLICT (user_id, artist_id) DO NOTHING;

INSERT INTO public.listening_history (history_id, user_id, song_id, played_at, duration_listened, event_id)
VALUES
  (9500001, 'pa5-listener-a', 9300001, '2026-12-28T08:00:00Z', 120, '00000000-0000-4000-8000-000000000001'),
  (9500002, 'pa5-listener-b', 9300052, '2026-12-28T09:00:00Z', 180, '00000000-0000-4000-8000-000000000002')
ON CONFLICT (history_id) DO NOTHING;

INSERT INTO public.song_comments (comment_id, song_id, user_id, content, parent_id)
VALUES
  (9600001, 9300052, 'pa5-listener-a', 'Clean rain atmosphere for testing.', NULL),
  (9600002, 9300052, 'pa5-listener-b', 'Reply fixture for thread retention.', 9600001)
ON CONFLICT (comment_id) DO NOTHING;

COMMIT;
