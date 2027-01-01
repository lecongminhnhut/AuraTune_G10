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
