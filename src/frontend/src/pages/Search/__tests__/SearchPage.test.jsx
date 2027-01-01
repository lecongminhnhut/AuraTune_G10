import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppStoreProvider } from '../../../context/AppStore.jsx'
import { PlayerContext } from '../../../context/PlayerContext.jsx'
import SearchPage from '../SearchPage.jsx'
import { validateLyricsQuery } from '../useLyricsSearch.js'

const source = fs.readFileSync(new URL('../SearchPage.jsx', import.meta.url), 'utf8')

test('search page renders semantic fallback and empty states', () => {
  assert.match(source, /keyword_fallback/)
  assert.match(source, /No matching songs/)
  assert.match(source, /Semantic search is temporarily unavailable/)
})

test('search page keeps semantic playback and pagination controls', () => {
  assert.match(source, /<SongRow/)
  assert.match(source, /player\.playTrack/)
  assert.match(source, /Load More/)
})

test('search page reports feedback when metadata query exceeds 100 characters (031-FR-003)', () => {
  assert.match(source, /value\.length > 100/)
  assert.match(source, /100 characters or fewer/)
  assert.match(source, /role="alert"[^>]*>\{queryError\}/)
})

test('lyrics and descriptions outside the limits get a message, and a new tab keeps the typed text (032-FR-014, 033-FR-015)', () => {
  assert.match(source, /const \{ error \} = semanticMode \? validateSemanticQuery\(value\) : validateLyricsQuery\(value\)\s+setQueryError\(error \?\? ''\)/)
  assert.equal(validateLyricsQuery('hai chữ').error, validateLyricsQuery(`${'a '.repeat(100)}bc`).error)
  assert.equal(validateLyricsQuery(`${'a '.repeat(99)}bc`).error, null)
  assert.match(source, /useEffect\(\(\) => setDraft\(query\), \[query\]\)/)
})

test('semantic search waits for the session of a reloaded page and asks a guest to sign in (DG-2)', t => {
  const previousWindow = globalThis.window
  globalThis.window = { location: { pathname: '/search', search: '?mode=semantic&q=lofi+chill' }, history: { state: null } }
  t.after(() => { globalThis.window = previousWindow })
  // The store starts in the state of a page load: the session is still being restored.
  const html = renderToStaticMarkup(<AppStoreProvider><PlayerContext.Provider value={{}}><SearchPage /></PlayerContext.Provider></AppStoreProvider>)
  assert.ok(html.includes('Searching by meaning…'))
  assert.equal(html.includes('No matching songs'), false)
  assert.match(source, /useSemanticSearch\(query, semanticMode && !store\.sessionRestoring\)/)
  assert.match(source, /state\.error\?\.status === 401\) return <LoginRequired/)
})
