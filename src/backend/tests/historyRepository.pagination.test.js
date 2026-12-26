import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findListeningAnalysis, setInMemoryHistory } from '../repositories/historyRepository.js';

function playback(id, playedAt, duration = 30) {
  return {
    id, user_id: 'listener', song_id: id, duration_listened: duration, played_at: playedAt,
    songs: { genre: 'Pop', title: 'Track', albums: { artists: { artist_id: '7', name: 'Artist' } } },
  };
}

function createPlaybackClient(rows, { rowCap = 1000, afterPage } = {}) {
  const calls = [];
  const client = {
    from(table) {
      assert.equal(table, 'listening_history');
      const filters = [];
      const ordering = [];
      let cursor = null;
      return {
        select(columns) {
          assert.match(columns, /id:history_id::text/);
          return this;
        },
        eq(column, value) { filters.push(row => row[column] === value); return this; },
        not(column) { filters.push(row => row[column] != null); return this; },
        gte(column, value) { filters.push(row => row[column] >= value); return this; },
        lte(column, value) { filters.push(row => row[column] <= value); return this; },
        order(column, options) { ordering.push([column, options.ascending]); return this; },
        or(predicate) {
          const match = /^played_at\.lt\.(.+),and\(played_at\.eq\.\1,history_id\.lt\.(\d+)\)$/.exec(predicate);
          assert.ok(match, 'cursor uses the same timestamp on both sides of the tie');
          cursor = { playedAt: match[1], id: match[2] };
          return this;
        },
        async limit(limit) {
          assert.deepEqual(ordering, [['played_at', false], ['history_id', false]]);
          calls.push(cursor);
          const matching = rows.filter(row => {
            if (!filters.every(matches => matches(row))) return false;
            if (!cursor || row.played_at < cursor.playedAt) return true;
            return row.played_at === cursor.playedAt && BigInt(row.id) < BigInt(cursor.id);
          });
          matching.sort((a, b) => b.played_at.localeCompare(a.played_at) || (BigInt(a.id) < BigInt(b.id) ? 1 : -1));
          const page = matching.slice(0, Math.min(limit, rowCap));
          afterPage?.(calls.length);
          return { data: page, error: null };
        },
      };
    },
  };
  return { client, calls };
}

test('listening analysis filters short plays before pagination and follows exact cursors past a lower API cap', async () => {
  const now = '2026-12-13T10:00:00.000Z';
  const first = 9007199254740993n;
  const rows = [
    ...Array.from({ length: 1000 }, (_, i) => playback(String(i + 1), now, 12)),
    ...Array.from({ length: 1001 }, (_, i) => playback(String(first + BigInt(i)), now)),
  ];
  const { client, calls } = createPlaybackClient(rows, { rowCap: 500 });
  const result = await findListeningAnalysis('listener', 'all', { client, now, timeZone: 'UTC' });
  assert.equal(result.totalPlays, 1001);
  assert.equal(result.totalDurationSeconds, 30030);
  assert.equal(result.trackBreakdown.length, 1001);
  assert.equal(result.dailyTrend.at(-1).durationSeconds, 30030);
  assert.deepEqual(calls.map(cursor => cursor?.id), [
    undefined, String(first + 501n), String(first + 1n), String(first),
  ]);
});

test('listening analysis counts one collaborative play for each credited artist', async () => {
  const now = '2026-12-13T10:00:00.000Z';
  const { client } = createPlaybackClient([playback('1', now, 45)]);
  client.rpc = async (name, params) => {
    assert.equal(name, 'catalog_song_artist_credit_roles');
    assert.deepEqual(params.p_song_ids, ['1']);
    const main = { song_id: '1', artist_id: '7', name: 'Main' };
    const feat = { song_id: '1', artist_id: '8', name: 'Feat', is_featured: true };
    return { data: [feat, main, feat] };
  };
  const result = await findListeningAnalysis('listener', '7', { client, now, timeZone: 'UTC' });
  assert.equal(result.totalPlays, 1);
  assert.deepEqual(result.trackBreakdown.map(track => [track.artistName, track.playsCount]), [['Main', 1]]);
  assert.deepEqual(result.artistBreakdown.map(artist => [artist.artistId, artist.playsCount]).sort(), [['7', 1], ['8', 1]]);
});

test('deleting a play from an earlier page does not skip the next page or split the summary and trend', async () => {
  const now = '2026-12-13T10:00:00.000Z';
  const rows = [playback('1', now, 60), playback('2', now, 90), playback('3', now, 120), playback('4', now, 150)];
  const { client, calls } = createPlaybackClient(rows, {
    rowCap: 2,
    afterPage(index) {
      if (index !== 1) return;
      rows.pop();
      rows.push(playback('5', '2026-12-13T10:00:01.000Z'));
    },
  });
  const result = await findListeningAnalysis('listener', '7', { client, now, timeZone: 'UTC' });
  assert.deepEqual(result.trackBreakdown.map(track => track.songId), ['4', '3', '2', '1']);
  assert.equal(result.totalDurationSeconds, 420);
  assert.equal(result.dailyTrend.at(-1).durationSeconds, 420);
  assert.deepEqual(calls.map(cursor => cursor?.id), [undefined, '3', '1']);
});

test('the seven-day local trend is independent of the selected 168-hour summary range across DST', async () => {
  const now = '2026-11-03T04:30:00.000Z';
  const { client } = createPlaybackClient([
    playback('9007199254740993', '2026-10-27T04:15:00.000Z', 60),
  ]);

  const result = await findListeningAnalysis('listener', '7', { client, now, timeZone: 'America/New_York' });
  assert.equal(result.totalPlays, 0);
  assert.equal(result.dailyTrend.find((day) => day.date === '2026-10-27')?.durationSeconds, 60);
});

test('in-memory aggregation also keeps the fixed local-calendar trend outside the 168-hour summary range', async () => {
  setInMemoryHistory([{
    id: 'dst-memory', user_id: 'listener', song_id: 'memory-track', listened_duration: 60,
    played_at: '2026-10-27T04:15:00.000Z',
  }]);
  try {
    const result = await findListeningAnalysis('listener', '7', {
      useInMemory: true, now: '2026-11-03T04:30:00.000Z', timeZone: 'America/New_York',
    });
    assert.equal(result.totalPlays, 0);
    assert.equal(result.dailyTrend.find((day) => day.date === '2026-10-27')?.durationSeconds, 60);
  } finally {
    setInMemoryHistory([]);
  }
});
