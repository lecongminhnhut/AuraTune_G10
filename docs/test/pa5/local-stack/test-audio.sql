-- PA5 local stack: playable audio for the PA5-11 catalog. Disposable databases only.
-- Run after the last run of src/database/seeds/pa5/pa5-catalog-seed.sql, which restores the placeholder URLs.
-- The player uses audio_url as it is, so it must point to the backend's own stream endpoint. That endpoint
-- finds no file for the song and serves a generated tone with the catalog length and HTTP Range support
-- (src/backend/utils/audioSource.js). audio_url is not part of the SC-001 snapshot hash.
UPDATE public.songs
SET audio_url = '/api/v1/songs/' || song_id || '/stream'
WHERE audio_url LIKE 'https://media.fixture.invalid/%';

-- Play totals of the seed. A database trigger adds every play to songs.total_plays and nothing takes one away, so
-- the data-<name>.sql files start from these numbers when they are loaded again. Not visible to the application.
CREATE SCHEMA IF NOT EXISTS pa5_local;
CREATE TABLE IF NOT EXISTS pa5_local.seed_totals AS SELECT song_id, total_plays FROM public.songs;
