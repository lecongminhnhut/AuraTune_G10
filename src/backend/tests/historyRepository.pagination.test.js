import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findListeningAnalysis, setInMemoryHistory } from '../repositories/historyRepository.js';

test('listening analysis filters short plays in the database query and paginates all qualifying rows', async () => {
  const now = new Date().toISOString();
  const rawRows = [
    ...Array.from({ length: 1000 }, (_, index) => ({
      history_id: `short-${index}`, user_id: 'listener', song_id: String(index + 1), duration_listened: 12,
      played_at: now, songs: { genre: 'Pop', title: 'Short', albums: { artists: { artist_id: '7', name: 'Artist' } } },
    })),
    ...Array.from({ length: 1001 }, (_, index) => ({
      history_id: `qualified-${index}`, user_id: 'listener', song_id: String(index + 2000), duration_listened: 30,
      played_at: now, songs: { genre: 'Pop', title: 'Qualified', albums: { artists: { artist_id: '7', name: 'Artist' } } },
    })),
  ];
  const calls = [];
  const client = {
    from(table) {
      assert.equal(table, 'listening_history');
      const filters = [];
      const query = {
        select() { return this; },
        eq(column, value) { filters.push(['eq', column, value]); return this; },
        not(column, operator, value) { filters.push(['not', column, operator, value]); return this; },
        gte(column, value) { filters.push(['gte', column, value]); return this; },
        async range(start, end) {
          calls.push({ start, end, filters: [...filters] });
          const filtered = rawRows.filter((row) => {
            const durationLimit = filters.find(([op, col]) => op === 'gte' && col === 'duration_listened')?.[2];
            const since = filters.filter(([op, col]) => op === 'gte' && col === 'played_at').map(([, , value]) => value).sort().at(-1);
            return (!durationLimit || row.duration_listened >= Number(durationLimit)) && (!since || row.played_at >= since);
          });
          return { data: filtered.slice(start, end + 1), error: null };
        },
      };
      return query;
    },
  };

  const result = await findListeningAnalysis('listener', 'all', { client, timeZone: 'UTC' });
  assert.equal(result.totalPlays, 1001);
  assert.equal(result.totalDurationSeconds, 30030);
  assert.equal(result.trackBreakdown.length, 1001);
  assert.equal(calls.length, 4); // Two pages for summary and two for the fixed daily trend.
  assert.ok(calls.every(({ filters }) => filters.some(([op, col, value]) => op === 'gte' && col === 'duration_listened' && Number(value) === 30)));
  assert.deepEqual(calls.map(({ start }) => start), [0, 1000, 0, 1000]);
});

test('the seven-day local trend is independent of the selected 168-hour summary range across DST', async () => {
  const now = '2026-11-03T04:30:00.000Z'; // 23:30 on Nov 2 after New York leaves daylight time.
  const rawRows = [{
    history_id: 'dst-edge', user_id: 'listener', song_id: '9007199254740993', duration_listened: 60,
    played_at: '2026-10-27T04:15:00.000Z',
    songs: { genre: 'Pop', title: 'DST edge', albums: { artists: { artist_id: '9', name: 'Artist' } } },
  }];
  const client = {
    from() {
      const filters = [];
      const query = {
        select() { return this; },
        eq() { return this; },
        not() { return this; },
        gte(column, value) { filters.push([column, value]); return this; },
        async range() {
          const start = filters.filter(([column]) => column === 'played_at').map(([, value]) => value).sort().at(-1);
          return { data: rawRows.filter((row) => !start || row.played_at >= start), error: null };
        },
      };
      return query;
    },
  };

  const result = await findListeningAnalysis('listener', '7', { client, now, timeZone: 'America/New_York' });
  assert.equal(result.totalPlays, 0); // Outside the summary's last 168 hours.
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
