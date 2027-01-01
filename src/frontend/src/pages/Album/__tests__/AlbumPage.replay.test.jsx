import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../AlbumPage.jsx', import.meta.url), 'utf8')

test('album page keeps Pause/Resume and exposes restart button when active (DISC-07 Option B)', () => {
  assert.match(source, /albumIsActive \? player\.togglePlayback\(\) : playWholeAlbum\(\)/)
  assert.match(source, /albumIsActive && <button[^>]*onClick=\{playWholeAlbum\}[^>]*aria-label="Phát lại từ đầu"/)
})
