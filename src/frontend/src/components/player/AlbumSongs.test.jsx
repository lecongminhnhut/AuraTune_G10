import { test } from 'node:test'
import assert from 'node:assert/strict'
import { otherAlbumSongs } from './AlbumSongs.jsx'

test('album shelf resolves the catalog album and excludes current and unrelated songs', () => {
  const tracks = [
    { id: '1', albumId: '4', trackNumber: 2 },
    { id: '2', albumId: 4, trackNumber: 3 },
    { id: '3', albumId: '5' },
    { id: '4', albumId: '4', trackNumber: 1 },
  ]
  assert.deepEqual(otherAlbumSongs({ id: 1 }, tracks), [tracks[3], tracks[1]])
  assert.deepEqual(otherAlbumSongs(tracks[2], tracks), [])
  assert.deepEqual(otherAlbumSongs({ id: '9' }, [{ id: '10' }]), [])
})
