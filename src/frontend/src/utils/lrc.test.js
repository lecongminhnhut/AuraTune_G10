import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeLyricsText, hasLrcTimestamps, INSTRUMENTAL_MARK, parseLrc } from './lrc.js'

describe('parseLrc', () => {
  test('reads [mm:ss.xx] lines into sorted { time, text } objects', () => {
    const lines = parseLrc('[00:12.50] Dòng thứ hai\n[00:01.00]Dòng đầu tiên\n[01:05.123]Dòng ba')
    assert.deepEqual(lines, [
      { time: 1, text: 'Dòng đầu tiên' },
      { time: 12.5, text: 'Dòng thứ hai' },
      { time: 65.123, text: 'Dòng ba' },
    ])
  })

  test('accepts [mm:ss], one-digit fractions and the [mm:ss:xx] variant', () => {
    assert.deepEqual(parseLrc('[00:03]a\n[00:04.5]b\n[00:05:25]c').map((line) => line.time), [3, 4.5, 5.25])
  })

  test('repeats a line once for every time tag it carries, keeping file order for equal times', () => {
    const lines = parseLrc('[00:10.00][00:40.00]Điệp khúc\n[00:10.00]Bè')
    assert.deepEqual(lines, [
      { time: 10, text: 'Điệp khúc' },
      { time: 10, text: 'Bè' },
      { time: 40, text: 'Điệp khúc' },
    ])
  })

  test('skips header tags and malformed lines instead of failing', () => {
    const lines = parseLrc([
      '[ti:Sài Gòn Lên Đèn]',
      '[ar:Nguyễn Thanh Huy]',
      'không có mốc thời gian',
      '[00:61.00]giây không hợp lệ',
      '[abc]rác',
      '[00:02.00]Hợp lệ',
      '',
    ].join('\n'))
    assert.deepEqual(lines, [{ time: 2, text: 'Hợp lệ' }])
  })

  test('applies [offset:ms] (positive shows lyrics sooner) and never goes below zero', () => {
    assert.deepEqual(parseLrc('[offset:+500]\n[00:00.20]a\n[00:10.00]b').map((line) => line.time), [0, 9.5])
    assert.deepEqual(parseLrc('[offset:-250]\n[00:10.00]b').map((line) => line.time), [10.25])
  })

  test('drops enhanced word tags and marks empty lines as instrumental', () => {
    assert.deepEqual(parseLrc('[00:01.00]<00:01.00>Nắng <00:01.50>không <00:02.00>tắt\n[00:05.00]'), [
      { time: 1, text: 'Nắng không tắt' },
      { time: 5, text: INSTRUMENTAL_MARK },
    ])
  })

  test('returns an empty array for empty, plain or non-text input', () => {
    assert.deepEqual(parseLrc(''), [])
    assert.deepEqual(parseLrc('Lời thường\nkhông có mốc'), [])
    assert.deepEqual(parseLrc(null), [])
    assert.deepEqual(parseLrc(42), [])
    assert.equal(hasLrcTimestamps('Lời thường'), false)
    assert.equal(hasLrcTimestamps('[00:01.00]Có mốc'), true)
  })
})

describe('decodeLyricsText (UTF-8, Vietnamese)', () => {
  const vietnamese = 'Phố khuya đèn vàng, mưa cuối hạ'

  test('decodes UTF-8 bytes and strips the byte order mark', () => {
    const bytes = new TextEncoder().encode(`\uFEFF[00:01.00]${vietnamese}\r\n`)
    assert.deepEqual(parseLrc(bytes), [{ time: 1, text: vietnamese }])
    assert.deepEqual(parseLrc(bytes.buffer), [{ time: 1, text: vietnamese }])
  })

  test('normalizes decomposed diacritics (NFD) to the composed form (NFC)', () => {
    const decomposed = vietnamese.normalize('NFD')
    assert.notEqual(decomposed, vietnamese)
    assert.equal(decodeLyricsText(decomposed), vietnamese)
    assert.equal(parseLrc(`[00:01.00]${decomposed}`)[0].text, vietnamese)
  })
})
