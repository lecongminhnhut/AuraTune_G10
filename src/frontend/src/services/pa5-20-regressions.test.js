import assert from 'node:assert/strict'
import { test } from 'node:test'
import { authApi } from './sessionApiClient.js'

test('PA5-20 authApi.logoutAll rejects with server message on HTTP 500', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  globalThis.fetch = async () => new Response(
    JSON.stringify({ status: 'error', message: 'Không thể đăng xuất khỏi tất cả thiết bị lúc này. Vui lòng thử lại.' }),
    { status: 500, headers: { 'Content-Type': 'application/json' } },
  )

  await assert.rejects(
    authApi.logoutAll('test-token'),
    (error) => error.status === 500 && error.message === 'Không thể đăng xuất khỏi tất cả thiết bị lúc này. Vui lòng thử lại.',
  )
})

test('PA5-20 a sign-out that the server did not confirm is finished at the next page load', async (t) => {
  const kept = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) } })
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'localStorage', previous); else delete globalThis.localStorage })
  const sent = []
  let logout = async () => { throw new TypeError('Failed to fetch') }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    sent.push(url.split('/auth/')[1])
    if (url.endsWith('/logout')) return logout(options)
    return Response.json(url.endsWith('/login') ? { success: true } : { status: 'success', data: {} })
  })
  await assert.rejects(authApi.logout())
  logout = async () => Response.json({ status: 'error' }, { status: 500 })
  await authApi.restoreSession()
  logout = async () => Response.json({ status: 'success' })
  await authApi.restoreSession()
  assert.deepEqual(sent, ['logout', 'logout', 'logout'], 'the session is not restored before the sign-out is confirmed')
  await authApi.restoreSession()
  assert.equal(sent.at(-1), 'refresh')

  // The answer to a slow sign-out must not remove the cookie of the next listener.
  logout = ({ signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
  const slow = authApi.logout()
  await authApi.login({})
  await assert.rejects(slow, { name: 'AbortError' })
  await authApi.restoreSession()
  assert.equal(sent.at(-1), 'refresh')
})
