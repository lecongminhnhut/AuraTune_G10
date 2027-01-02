-- PA5 test data for the demo (PA5-24) and its rehearsals on the local stack.
-- Loaded by `start.mjs --studio --cloudinary --data demo`. Loading it again gives the same state. Disposable databases only.
--
-- The seed has two managed songs, 9300052 and 9300054, whose files are in no Cloudinary account. With --cloudinary the
-- application offers them like every other song, so "Phát album" on 9200002 would start with a song that cannot play.
-- Hidden by their artist, they leave the album, Home and the search. The album then plays 9300057 and 9300058.
UPDATE public.songs SET artist_preference = 'hidden' WHERE song_id IN (9300052, 9300054);
