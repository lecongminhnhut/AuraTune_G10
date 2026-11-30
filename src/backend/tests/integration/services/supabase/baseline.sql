-- Minimal fixture for the existing bigint catalog and playlist schema.
-- The auth tables come from migration 001. This file is only used by CI.
CREATE TABLE public.artists (
  artist_id bigint PRIMARY KEY,
  user_id text UNIQUE REFERENCES public.users (user_id),
  name text NOT NULL,
  biography text,
  image_url text
);

CREATE TABLE public.albums (
  album_id bigint PRIMARY KEY,
  artist_id bigint REFERENCES public.artists (artist_id),
  title text NOT NULL,
  release_date date,
  image_url text
);

CREATE TABLE public.songs (
  song_id bigint PRIMARY KEY,
  album_id bigint REFERENCES public.albums (album_id),
  title text NOT NULL,
  genre text,
  duration integer,
  audio_url text,
  image_url text,
  total_plays bigint DEFAULT 0
);

CREATE TABLE public.user_liked_songs (
  user_id text REFERENCES public.users (user_id),
  song_id bigint REFERENCES public.songs (song_id),
  liked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, song_id)
);

CREATE TABLE public.playlists (
  playlist_id bigint PRIMARY KEY,
  user_id_creator text REFERENCES public.users (user_id),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'Private',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.playlist_songs (
  playlist_id bigint REFERENCES public.playlists (playlist_id),
  song_id bigint REFERENCES public.songs (song_id),
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (playlist_id, song_id)
);

CREATE TABLE public.playlist_shared_users (
  playlist_id bigint REFERENCES public.playlists (playlist_id),
  shared_with_user_id text REFERENCES public.users (user_id),
  shared_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (playlist_id, shared_with_user_id)
);
