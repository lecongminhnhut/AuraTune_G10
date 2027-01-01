import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withoutSession } from '../../src/context/AppStore.jsx'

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
