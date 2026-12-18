-- Seed only in a disposable database after the auth, catalog and playlist migrations.
INSERT INTO users (id, user_id, email, name, display_name) VALUES
  ('qa-owner', 'qa-owner', 'owner-qa@example.invalid', 'Playlist Owner', 'Playlist Owner'),
  ('qa-member', 'qa-member', 'member-qa@example.invalid', 'Playlist Member', 'Playlist Member');
INSERT INTO user_sessions (session_id, user_id, refresh_token_hash, inactive_at, expires_at) VALUES
  ('qa-session-a', 'qa-owner', 'distinct-fixture-a', now() + interval '1 day', now() + interval '1 day'),
  ('qa-session-b', 'qa-member', 'distinct-fixture-b', now() + interval '1 day', now() + interval '1 day');
INSERT INTO artists (artist_id, user_id, name, artist_visibility) VALUES (7, 'qa-owner', 'Fixture Artist', 'public');
UPDATE users SET role = 'artist' WHERE id = 'qa-owner';
INSERT INTO albums (album_id, artist_id, title) VALUES (12, 7, 'Fixture Album');
INSERT INTO songs (song_id, album_id, title, genre, duration, audio_url) VALUES
  (90, 12, 'Playlist Opening Track', 'Jazz', 30, 'https://example.invalid/open.mp3'),
  (91, 12, 'Playlist Guest Track', 'Jazz', 30, 'https://example.invalid/guest.mp3');
INSERT INTO playlists (playlist_id, user_id_creator, name, status) VALUES (26, 'qa-owner', 'Collaboration Fixture', 'Private');
INSERT INTO playlist_songs (playlist_id, song_id, sort_order, added_by_user_id) VALUES (26, 90, 0, 'qa-owner');
