import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ARTIST_FOLLOWERS_CHANGED_EVENT, watchArtistFollowers } from './useArtistProfile.js'

const settle = () => new Promise((resolve) => setImmediate(resolve))

function setup() {
  const target = new EventTarget()
  const requests = []
  const shown = []
  const stop = watchArtistFollowers({
    artistId: '7',
    target,
    onArtist: (artist) => shown.push(artist.followerCount),
    load: (id, { signal }) => new Promise((resolve, reject) => requests.push({ id, signal, resolve, reject })),
  })
  return { requests, shown, stop, follow: () => target.dispatchEvent(new Event(ARTIST_FOLLOWERS_CHANGED_EVENT)) }
}

test('a confirmed follow reads the profile again; only the newest answer is shown', async () => {
  const { requests, shown, stop, follow } = setup()
  assert.equal(requests.length, 0, 'the page itself loads the first profile')
  follow()
  follow()
  assert.deepEqual(requests.map((request) => [request.id, request.signal.aborted]), [['7', true], ['7', false]])
  requests[1].resolve({ followerCount: '12' })
  requests[0].resolve({ followerCount: '11' })
  await settle()
  assert.deepEqual(shown, ['12'])
  stop()
})

test('a failed refresh, or one that ends after leaving the page, keeps what is shown', async () => {
  const { requests, shown, stop, follow } = setup()
  follow()
  requests[0].reject(new Error('offline'))
  await settle()
  follow()
  stop()
  requests[1].resolve({ followerCount: '13' })
  follow()
  await settle()
  assert.deepEqual(shown, [])
  assert.equal(requests.length, 2)
})
