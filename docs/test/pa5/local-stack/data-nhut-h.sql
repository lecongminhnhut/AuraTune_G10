-- Disposable PA5 local stack only. Restore the two listeners before each run.
BEGIN;
DELETE FROM public.public_play_events WHERE listener_id IN ('{{Listener A}}','{{Listener B}}');
UPDATE public.songs s SET total_plays = t.total_plays FROM pa5_local.seed_totals t WHERE t.song_id = s.song_id;
DELETE FROM public.listening_history WHERE user_id IN ('{{Listener A}}','{{Listener B}}');
DELETE FROM public.user_liked_songs WHERE user_id IN ('{{Listener A}}','{{Listener B}}');
DELETE FROM public.user_follows_artist WHERE user_id IN ('{{Listener A}}','{{Listener B}}');
INSERT INTO public.listening_history(user_id,song_id,played_at,duration_listened,event_id)
SELECT CASE who WHEN 'A' THEN '{{Listener A}}' ELSE '{{Listener B}}' END,
       9300000+n,now()-age_days*interval '1 day',secs,gen_random_uuid()
FROM (VALUES
 ('A',1,1,60),('A',2,2,41),('A',4,3,30),('A',5,10,45),
 ('A',6,31,50),('A',7,366,90),('B',3,1,75)
) AS v(who,n,age_days,secs);
COMMIT;
