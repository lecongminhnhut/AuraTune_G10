CREATE ROLE anon NOLOGIN;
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
CREATE VIEW artist_profile_public AS SELECT artist_id AS id FROM artists WHERE public;
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT ON songs, albums, artists, artist_profile_public TO anon;

INSERT INTO artists VALUES (7, 'Public artist', true), (8, 'Private artist', false),
  (9007199254740993, 'Bigint public artist', true);
INSERT INTO songs (song_id, title, lyrics, is_active, total_plays)
VALUES (1, 'Hidden match', 'đúng lời', false, 10000);
INSERT INTO songs (song_id, title, lyrics)
SELECT id, 'Filler ' || id, 'không khớp'
FROM generate_series(2, 1000) AS id;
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
