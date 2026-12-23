import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Review of PR #119: songs.total_plays must equal the plays that really happened, also when a
// listener deletes a counted play from their history before the totals are reconciled. The totals
// come from public_play_events (022), which keeps such a play. Real migrations on PGlite.

const migration = (name) => readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8');

// The first version of the counter, as it was applied by hand on the shared project
// (021_song_total_plays.sql of an earlier revision of this pull request).
const FIRST_COUNTER = `
  CREATE OR REPLACE FUNCTION public.count_song_play() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
  BEGIN
    UPDATE public.songs SET total_plays = COALESCE(total_plays, 0) + 1 WHERE song_id = NEW.song_id;
    RETURN NULL;
  END;
  $function$;
  DROP TRIGGER IF EXISTS listening_history_count_song_play ON public.listening_history;
  CREATE TRIGGER listening_history_count_song_play AFTER INSERT ON public.listening_history
    FOR EACH ROW WHEN (NEW.song_id IS NOT NULL) EXECUTE FUNCTION public.count_song_play();
`;

async function database(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE users (user_id text PRIMARY KEY);
    CREATE TABLE songs (song_id bigint PRIMARY KEY, title text NOT NULL, total_plays integer DEFAULT 0);
    INSERT INTO users VALUES ('listener-a'), ('listener-b');
    INSERT INTO songs (song_id, title, total_plays) VALUES
      (1, 'Played before and after', 0), (2, 'Never counted', NULL), (3, 'Seeded above its plays', 500), (4, 'No plays', NULL), (5, 'No plays yet', 0);
  `);
  await db.exec(await migration('007_listening_history.sql'));
  return {
    db,
    apply: async (...names) => { for (const name of names) await db.exec(await migration(name)); },
    listen: async (songId, user = 'listener-a') => (await db.query('INSERT INTO listening_history (user_id, song_id, duration_listened) VALUES ($1, $2, 31) RETURNING history_id', [user, songId])).rows[0].history_id,
    remove: (historyId) => db.query('DELETE FROM listening_history WHERE history_id = $1', [historyId]),
    totals: async () => Object.fromEntries((await db.query('SELECT song_id::text AS id, total_plays FROM songs ORDER BY song_id')).rows.map((row) => [row.id, row.total_plays])),
  };
}
const EVENTS = ['021_listening_history_event_idempotency.sql', '022_public_play_count_events.sql'];
const TOTALS = '029_song_total_plays.sql';

test('new database: totals start from existing plays in the transaction that turns the counter on', async (t) => {
  const { apply, listen, remove, totals } = await database(t);
  await listen(1); await listen(1, 'listener-b');
  await listen(2); await listen(2); await listen(2);
  await listen(3);
  await apply(...EVENTS, TOTALS);
  assert.deepEqual(await totals(), { 1: 2, 2: 3, 3: 500, 4: null, 5: 0 });

  // Two old plays, one new play that is counted and then deleted from the history: still 3.
  await remove(await listen(1));
  assert.equal((await totals())['1'], 3);
  await apply('022_public_play_count_events.sql', TOTALS);
  assert.deepEqual(await totals(), { 1: 3, 2: 3, 3: 500, 4: null, 5: 0 }, 'running it again adds nothing');
});

test('database with the first counter: a counted play deleted before reconciling is not lost', async (t) => {
  const { db, apply, listen, remove, totals } = await database(t);
  await listen(1); await listen(1, 'listener-b');
  await apply(...EVENTS);
  await db.exec(FIRST_COUNTER);
  const counted = await listen(1);
  assert.equal((await totals())['1'], 1, 'the first counter only knew the new play');
  await remove(counted);

  await apply(TOTALS);
  assert.equal((await totals())['1'], 3);
  await apply(TOTALS);
  assert.equal((await totals())['1'], 3, 'running it again adds nothing');

  // The first counter is gone, so a new play counts once, not twice.
  await listen(1);
  assert.equal((await totals())['1'], 4);
  const triggers = await db.query("SELECT tgname FROM pg_trigger WHERE tgname LIKE '%count_song_play'");
  assert.deepEqual(triggers.rows.map((row) => row.tgname), ['public_play_events_count_song_play']);
});

test('the event store may also arrive after the first counter, before the play is deleted', async (t) => {
  const { db, apply, listen, remove, totals } = await database(t);
  await listen(1); await listen(1, 'listener-b');
  await db.exec(FIRST_COUNTER);
  const counted = await listen(1);
  await apply(...EVENTS);
  await remove(counted);
  await apply(TOTALS);
  await apply(TOTALS);
  assert.equal((await totals())['1'], 3);
});

test('a retried play counts once, even after its history row was deleted', async (t) => {
  const { db, apply, totals } = await database(t);
  await apply(...EVENTS, TOTALS);
  const event = '11111111-1111-4111-8111-111111111111';
  const send = () => db.query("INSERT INTO listening_history (user_id, song_id, duration_listened, event_id) VALUES ('listener-a', 5, 31, $1) ON CONFLICT DO NOTHING", [event]);
  await send();
  await send();
  assert.equal((await totals())['5'], 1);
  await db.query('DELETE FROM listening_history WHERE event_id = $1', [event]);
  await send();
  assert.equal((await totals())['5'], 1);
});

test('clearing a whole history never lowers a total', async (t) => {
  const { db, apply, listen, totals } = await database(t);
  await apply(...EVENTS, TOTALS);
  await listen(1); await listen(1); await listen(5, 'listener-b');
  await db.query("DELETE FROM listening_history WHERE user_id IN ('listener-a', 'listener-b')");
  await apply(TOTALS);
  assert.deepEqual(await totals(), { 1: 2, 2: null, 3: 500, 4: null, 5: 1 });
});

test('without the event store the migration stops and changes nothing', async (t) => {
  const { db, apply, listen, totals } = await database(t);
  await listen(1);
  await assert.rejects(apply(TOTALS), /022_public_play_count_events\.sql/);
  await db.exec('ROLLBACK');
  assert.equal((await totals())['1'], 0);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM pg_trigger WHERE tgname LIKE '%count_song_play'")).rows[0].n, 0);
});
