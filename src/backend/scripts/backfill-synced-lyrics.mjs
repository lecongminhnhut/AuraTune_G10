import { setTimeout as wait } from 'node:timers/promises'
import { parseLyrics } from '../utils/lyrics.js'

const normalize = value => String(value ?? '').normalize('NFC').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const valid = text => parseLyrics(text).synced.some(line => /[\p{L}\p{N}]/u.test(line.text))

export function match(song, results) {
  const difference = item => song.duration ? Math.abs(Number(item.duration) - song.duration) : 0
  return results.filter(item => item && !item.instrumental && typeof item.syncedLyrics === 'string'
    && normalize(item.trackName) === normalize(song.title)
    && normalize(item.artistName) === normalize(song.artist)
    && (!song.duration || difference(item) <= 5)
    && !item.syncedLyrics.includes('\uFFFD') && valid(item.syncedLyrics))
    .sort((a, b) => difference(a) - difference(b))[0]
}

let nextRequest = 0
async function lookup(endpoint, params) {
  const url = 'https://lrclib.net/api/' + endpoint + '?' + new URLSearchParams(params)
  for (let attempt = 0; attempt < 4; attempt++) {
    await wait(Math.max(0, nextRequest - Date.now()))
    nextRequest = Date.now() + 450
    let response
    try {
      response = await fetch(url, { headers: { 'User-Agent': 'AuraTune_G10/1.0 (https://github.com/lecongminhnhut/AuraTune_G10)' },
        signal: AbortSignal.timeout(12000) })
      if (response.ok) return await response.json()
    } catch {
      if (attempt === 3) throw new Error('LRCLIB network or JSON error')
    }
    if (response?.status === 404) return null
    if (response && ![408, 429].includes(response.status) && response.status < 500)
      throw new Error('LRCLIB HTTP ' + response.status)
    const retry = response?.headers.get('retry-after')
    const delay = retry ? Number(retry) * 1000 || Date.parse(retry) - Date.now() : 0
    nextRequest = Date.now() + Math.max(delay || 0, 1000 * 2 ** attempt)
    if (attempt === 3) throw new Error('LRCLIB HTTP ' + response.status)
  }
}

export async function findLyrics(song, request = lookup) {
  const params = { track_name: song.title, artist_name: song.artist }
  if (song.duration) params.duration = String(Math.round(song.duration))
  if (song.album) params.album_name = song.album
  let exact
  try { exact = await request('get', params) }
  catch (error) { if (error.message !== 'LRCLIB HTTP 400') throw error }
  return match(song, [exact]) ?? match(song, await request('search', { q: song.title + ' ' + song.artist }) ?? [])
}

async function database(query, lyrics) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const base = new URL(process.env.SUPABASE_URL)
  if (!key || base.protocol !== 'https:') throw new Error('Check Supabase configuration')
  const write = lyrics !== undefined
  const res = await fetch(new URL('/rest/v1/songs?' + new URLSearchParams(query), base), {
    method: write ? 'PATCH' : 'GET', signal: AbortSignal.timeout(20000), redirect: 'error',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: write ? JSON.stringify({ lyrics }) : undefined,
  })
  if (!res.ok) throw new Error('Supabase HTTP ' + res.status)
  return res.json()
}

export async function backfill({ dryRun, db = database, find = findLyrics }) {
  const report = { dryRun, total: 0, skipped: 0, instrumental: 0, processed: 0, matched: 0, updated: 0, matches: [], failures: [] }
  let cursor
  while (true) {
    const rows = await db({
      select: 'song_id:song_id::text,title,duration,lyrics,artists!management_artist_id(name),albums(title,artists(name))',
      order: 'song_id.asc', limit: '100', ...(cursor ? { song_id: 'gt.' + cursor } : {}),
    })
    if (!rows.length) break
    for (const row of rows) {
      cursor = row.song_id
      report.total++
      const existing = parseLyrics(row.lyrics)
      if (existing.synced.length) { report.skipped++; continue }
      if (!existing.plain) { report.instrumental++; continue }
      report.processed++
      const song = { id: cursor, title: row.title?.trim(), artist: row.artists?.name ?? row.albums?.artists?.name ?? '',
        album: row.albums?.title, duration: Number(row.duration) || null }
      try {
        if (!normalize(song.title) || !normalize(song.artist)) throw new Error('Missing metadata')
        const candidate = await find(song)
        if (!candidate) throw new Error('No reliable synced match')
        const lyrics = candidate.syncedLyrics.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim().normalize('NFC')
        report.matched++
        report.matches.push({ ...song, lrclibId: candidate.id, seconds: candidate.duration })
        if (dryRun) continue
        // Compare the original text atomically so a concurrent lyric edit cannot be overwritten.
        const previous = 'eq.' + row.lyrics
        const changed = await db({ song_id: 'eq.' + cursor, lyrics: previous, select: 'song_id,lyrics' }, lyrics)
        if (changed.length !== 1 || changed[0].lyrics !== lyrics) throw new Error('Changed concurrently or write not verified')
        report.updated++
      } catch (error) {
        report.failures.push({ id: cursor, title: song.title, artist: song.artist, reason: error.message })
      }
    }
  }
  report.failed = report.failures.length
  return report
}

if (import.meta.main) {
  const flags = process.argv.slice(2)
  if (flags.length !== 1 || !['--dry-run', '--apply'].includes(flags[0])) throw new Error('Choose --dry-run or --apply')
  console.log(JSON.stringify(await backfill({ dryRun: flags[0] === '--dry-run' }), null, 2))
}
