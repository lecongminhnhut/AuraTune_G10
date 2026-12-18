CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role BYPASSRLS;
CREATE ROLE authenticator LOGIN PASSWORD 'disposable-fixture-only';
GRANT anon TO authenticator;

CREATE TABLE artists (artist_id bigint PRIMARY KEY, name text, public boolean NOT NULL);
CREATE TABLE albums (
  album_id bigint PRIMARY KEY,
  artist_id bigint REFERENCES artists(artist_id),
  title text,
  release_date date,
  image_url text
);
CREATE TABLE songs (
  song_id bigint PRIMARY KEY,
  album_id bigint REFERENCES albums(album_id),
  title text NOT NULL,
  lyrics text,
  is_active boolean NOT NULL DEFAULT true,
  status text DEFAULT 'active',
  deleted_at timestamptz,
  admin_restricted boolean NOT NULL DEFAULT false,
  management_artist_id bigint,
  artist_preference text,
  total_plays integer NOT NULL DEFAULT 0,
  audio_url text
);
CREATE VIEW artist_profile_public AS
  SELECT artist_id::text AS id, name, NULL::text AS image_url, NULL::text AS biography FROM artists WHERE public;
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT ON songs, albums, artists, artist_profile_public TO anon;

INSERT INTO artists VALUES (7, 'Public artist', true), (8, 'Private artist', false),
  (9007199254740993, 'Bigint public artist', true);
INSERT INTO songs (song_id, title, lyrics, is_active, total_plays)
VALUES (1, 'Hidden match', 'đúng lời', false, 10000);
INSERT INTO songs (song_id, title, lyrics)
SELECT id, 'Filler ' || id, 'không khớp'
FROM generate_series(2, 1000) AS id WHERE id NOT IN (22, 45);
INSERT INTO songs (song_id, title, lyrics, total_plays)
VALUES (1001, 'Public match', 'đúng lời', 10),
       (1002, 'Second public match', 'đúng lời', 9);
INSERT INTO songs (song_id, title, lyrics, management_artist_id, artist_preference, total_plays)
VALUES (2000, 'Managed public', 'đúng lời', 7, 'active', 100),
       (2001, 'Managed private', 'đúng lời', 8, 'active', 200);
INSERT INTO songs (song_id, title, management_artist_id, artist_preference, total_plays)
VALUES (3000, 'Bigint managed artist', 9007199254740993, 'active', 50);
INSERT INTO songs (song_id, title, total_plays)
VALUES (9007199254740993, 'Bigint legacy', 500);

ALTER TABLE songs ADD COLUMN genre text, ADD COLUMN duration integer, ADD COLUMN image_url text,
  ADD COLUMN track_number integer, ADD COLUMN release_date date;
CREATE TABLE artist_song_credits (
  artist_id bigint REFERENCES artists(artist_id), song_id bigint REFERENCES songs(song_id),
  PRIMARY KEY (artist_id, song_id)
);
CREATE TABLE listening_history (history_id bigint PRIMARY KEY, song_id bigint, played_at timestamptz);
GRANT SELECT ON listening_history TO anon;
INSERT INTO artists VALUES (11, 'Guest performer', true);
INSERT INTO albums VALUES (13, 7, 'Fixture Studio album', '2026-12-01', NULL);
INSERT INTO songs (song_id, album_id, title, lyrics, genre, duration, management_artist_id, artist_preference, audio_url, track_number)
VALUES (22, 13, 'Fixture Ballad', 'đèn nhỏ bên hiên đợi mưa', 'Ballad', 30, 7, 'active', 'https://res.cloudinary.com/fixture-media/video/upload/fixture.mp3', 2),
       (45, 13, 'Fixture single', NULL, 'Ballad', 30, 7, 'active', NULL, 1),
       (2002, 13, 'Uncredited album track', NULL, 'Jazz', 30, NULL, NULL, 'https://example.invalid/uncredited.mp3', 3),
       (2003, 13, 'Hidden credited track', NULL, 'Ballad', 30, 7, 'hidden', NULL, 4),
       (2004, NULL, 'Piano đêm dịu êm', 'Không gian tĩnh lặng, nhịp mưa rơi bên hiên. Giai điệu piano dành cho tập trung và đọc sách.', 'Chill', 30, NULL, NULL, 'https://example.invalid/piano.mp3', NULL);
INSERT INTO artist_song_credits VALUES (7,22),(11,22),(8,22),(7,45),(7,2003);
INSERT INTO listening_history VALUES (1,22,'2026-12-02T12:00:00Z'),(2,45,'2026-11-30T12:00:00Z'),(3,45,'2026-11-20T12:00:00Z');
