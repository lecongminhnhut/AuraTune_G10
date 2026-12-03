import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_QUEUE_ITEMS, addTrack, addTracks, clearUpcomingTracks, fitQueue, freeSlots, moveUpcoming,
  playNextTrack, removeTrack, startQueue, upcomingOf, visibleCount,
} from './queue.js'

// Group 050: queue rules (051 view, 052 add/remove, 053 reorder, 054 play next).

const track = (id) => ({ id: String(id), title: `Song ${id}` })
const tracks = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => track(from + index))
const ids = (queue) => queue.map((item) => item.id).join(',')

// [a played] [b current] [c, d upcoming]
const queue = ['a', 'b', 'c', 'd'].map(track)

describe('queue capacity (051-FR-013, 052-FR-012)', () => {
  test('the limit is 50 and counts the current track and the upcoming tracks only', () => {
    assert.equal(MAX_QUEUE_ITEMS, 50)
    assert.equal(visibleCount(queue, 'b'), 3)
    assert.equal(freeSlots(queue, 'b'), 47)
    assert.equal(visibleCount(queue, 'missing'), 4)
  })

  test('fitQueue drops played tracks first, oldest first, then trims the end', () => {
    const long = tracks(1, 60)
    assert.equal(ids(fitQueue(long, '20')), ids(tracks(11, 60)), '10 played tracks dropped, current kept')
    assert.equal(ids(fitQueue(long, '1')), ids(tracks(1, 50)), 'nothing played: the end is trimmed')
    assert.equal(ids(fitQueue(long, '55')), ids(tracks(11, 60)))
    assert.equal(fitQueue(queue, 'b'), queue, 'short queues are returned unchanged')
  })

  test('startQueue removes duplicate ids and keeps 50 tracks from the start track', () => {
    const list = [...tracks(1, 70), track(3)]
    const started = startQueue(list, '1')
    assert.equal(started.length, 50)
    assert.equal(ids(started), ids(tracks(1, 50)))
    const fromMiddle = startQueue(tracks(1, 80), '60')
    assert.equal(fromMiddle.length, 50)
    assert.equal(visibleCount(fromMiddle, '60'), 21, 'all 21 tracks from the start track stay')
  })
})

describe('addTrack (052)', () => {
  test('adds a new track to the end (FR-001)', () => {
    const result = addTrack(queue, 'b', track('e'))
    assert.equal(result.status, 'added')
    assert.equal(ids(result.queue), 'a,b,c,d,e')
  })

  test('refuses the current track and tracks already upcoming, without changes (FR-003, FR-004)', () => {
    assert.deepEqual(addTrack(queue, 'b', track('b')), { status: 'playing', queue })
    assert.deepEqual(addTrack(queue, 'b', track('d')), { status: 'duplicate', queue })
  })

  test('moves an already played track to the end (FR-005)', () => {
    assert.equal(ids(addTrack(queue, 'b', track('a')).queue), 'b,c,d,a')
  })

  test('refuses a new track when 50 tracks are shown, even with played tracks hidden (FR-012)', () => {
    const full = tracks(1, 50)
    assert.deepEqual(addTrack(full, '1', track('x')), { status: 'full', queue: full })
    const withHistory = [track('old'), ...full]
    assert.equal(addTrack(withHistory, '1', track('x')).status, 'full')
  })

  test('drops the oldest played track to make room when the shown part has space', () => {
    const list = tracks(1, 50)
    const result = addTrack(list, '5', track('x'))
    assert.equal(result.status, 'added')
    assert.equal(result.queue.length, 50)
    assert.equal(result.queue[0].id, '2')
    assert.equal(result.queue.at(-1).id, 'x')
  })
})

describe('addTracks (052-FR-007, FR-012)', () => {
  test('adds only new tracks and reports what was skipped', () => {
    const result = addTracks(queue, 'b', [track('c'), track('e'), track('b'), track('e'), track('f')])
    assert.deepEqual({ added: result.added, skipped: result.skipped, overflow: result.overflow }, { added: 2, skipped: 2, overflow: 0 })
    assert.equal(ids(result.queue), 'a,b,c,d,e,f')
  })

  test('adds only the tracks that fit within 50 and reports the rest as overflow', () => {
    const list = tracks(1, 48)
    const result = addTracks(list, '1', tracks(100, 104))
    assert.equal(result.added, 2)
    assert.equal(result.overflow, 3)
    assert.equal(result.queue.length, 50)
    assert.equal(ids(result.queue.slice(-2)), '100,101')
  })

  test('returns the same queue when nothing is new', () => {
    const result = addTracks(queue, 'b', [track('c'), track('d')])
    assert.equal(result.added, 0)
    assert.equal(result.queue, queue)
  })
})

describe('playNextTrack (054)', () => {
  test('places the track right after the current one and pins it for shuffle (FR-002, FR-009)', () => {
    const result = playNextTrack(queue, 'b', [], track('e'))
    assert.equal(result.status, 'queued')
    assert.equal(ids(result.queue), 'a,b,e,c,d')
    assert.deepEqual(result.pinnedNextIds, ['e'])
  })

  test('moves an upcoming track without duplicating it and keeps the others in order (FR-003, FR-004)', () => {
    const result = playNextTrack(queue, 'b', [], track('d'))
    assert.equal(ids(result.queue), 'a,b,d,c')
  })

  test('the most recent choice plays first (FR-005)', () => {
    const first = playNextTrack(queue, 'b', [], track('e'))
    const second = playNextTrack(first.queue, 'b', first.pinnedNextIds, track('f'))
    assert.equal(ids(second.queue), 'a,b,f,e,c,d')
    assert.deepEqual(second.pinnedNextIds, ['f', 'e'])
  })

  test('leaves the queue unchanged for the current track (FR-007)', () => {
    assert.deepEqual(playNextTrack(queue, 'b', [], track('b')), { status: 'playing', queue, pinnedNextIds: [] })
  })

  test('refuses a new track when the queue is full, but can still move an upcoming one', () => {
    const full = tracks(1, 50)
    assert.equal(playNextTrack(full, '1', [], track('x')).status, 'full')
    const moved = playNextTrack(full, '1', [], track('50'))
    assert.equal(moved.status, 'queued')
    assert.equal(moved.queue[1].id, '50')
    assert.equal(moved.queue.length, 50)
  })
})

describe('removeTrack and clearUpcomingTracks (052-FR-008/009, 051-FR-006)', () => {
  test('removes an upcoming track and its play-next pin', () => {
    const result = removeTrack(queue, 'b', ['c'], 'c')
    assert.equal(ids(result.queue), 'a,b,d')
    assert.deepEqual(result.pinnedNextIds, [])
  })

  test('never removes the current track', () => {
    assert.equal(removeTrack(queue, 'b', [], 'b'), null)
    assert.equal(removeTrack(queue, 'b', [], 'missing'), null)
  })

  test('clearing keeps played tracks and the current track', () => {
    assert.equal(ids(clearUpcomingTracks(queue, 'b')), 'a,b')
  })
})

describe('moveUpcoming (053)', () => {
  const longer = ['a', 'b', 'c', 'd', 'e'].map(track)

  test('step controls swap a track with its neighbour (FR-002)', () => {
    assert.equal(ids(moveUpcoming(longer, 'b', 'c', 1)), 'a,b,d,c,e')
    assert.equal(ids(moveUpcoming(longer, 'b', 'e', 1)), 'a,b,c,e,d')
  })

  test('drag and drop moves a track to any upcoming position (FR-001)', () => {
    assert.equal(ids(moveUpcoming(longer, 'b', 'e', 0)), 'a,b,e,c,d')
    assert.equal(ids(upcomingOf(moveUpcoming(longer, 'b', 'c', 2), 'b')), 'd,e,c')
  })

  test('returns null for the same position, the current track, or positions outside the list (FR-005, FR-006)', () => {
    assert.equal(moveUpcoming(longer, 'b', 'c', 0), null)
    assert.equal(moveUpcoming(longer, 'b', 'b', 1), null)
    assert.equal(moveUpcoming(longer, 'b', 'a', 0), null, 'played tracks are not part of the upcoming list')
    assert.equal(moveUpcoming(longer, 'b', 'c', -1), null)
    assert.equal(moveUpcoming(longer, 'b', 'c', 3), null)
  })

  test('finds the track by id, so a track change during a drag does not move the wrong track', () => {
    // The drag started while "b" was playing; "c" became current before the drop.
    assert.equal(ids(moveUpcoming(longer, 'c', 'e', 0)), 'a,b,c,e,d')
  })
})
