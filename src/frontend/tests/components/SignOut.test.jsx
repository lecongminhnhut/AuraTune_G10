import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sessionIsOpen, withoutSession } from '../../src/context/AppStore.jsx'

test('signing out drops the profile and the library of that listener only', () => {
  const state = {
    session: { source: 'backend', userId: 'a', token: 't' },
    users: [{ id: 'a', email: 'a@example.invalid' }, { id: 'b', email: 'b@example.invalid' }],
    libraries: { a: { likedIds: ['1'] }, b: { likedIds: ['2'] } },
    aiAvailable: true,
  }
  assert.deepEqual(withoutSession(state), { session: null, users: [state.users[1]], libraries: { b: state.libraries.b }, aiAvailable: true })
  assert.deepEqual(withoutSession({ ...state, session: null }).users, state.users)
})

test('PA5-BUG-050-008 the end of an access token does not end a backend session', () => {
  const signedInAt = Date.parse('2027-01-03T02:00:00Z')
  const expiresAt = new Date(signedInAt + 900_000).toISOString()
  const later = signedInAt + 16 * 60_000
  assert.equal(sessionIsOpen({ source: 'backend', userId: 'a', token: 't', expiresAt }, later), true)
  // A session without a server has nobody who could renew it.
  assert.equal(sessionIsOpen({ source: 'local', userId: 'a', expiresAt }, later), false)
  assert.equal(sessionIsOpen({ source: 'local', userId: 'a', expiresAt }, signedInAt), true)
  assert.equal(sessionIsOpen(null), false)
})
