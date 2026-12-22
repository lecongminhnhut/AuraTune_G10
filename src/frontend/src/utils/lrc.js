// Đọc lời bài hát định dạng LRC ("[mm:ss.xx] lời") thành các dòng có mốc thời gian.
// Hàm thuần, không phụ thuộc React hay <audio>, để kiểm thử độc lập.
//
// Hỗ trợ:
// - mốc [mm:ss], [mm:ss.x], [mm:ss.xx], [mm:ss.xxx] và [mm:ss:xx]; nhiều mốc trên một dòng
//   ("[00:12.00][01:30.00]điệp khúc") cho ra một dòng cho mỗi mốc;
// - thẻ đầu tệp ([ti:], [ar:], [al:], [by:], [length:], ...) bị bỏ qua, [offset:±ms] được áp dụng;
// - mốc theo từng chữ của LRC mở rộng ("<00:12.30>chữ") bị bỏ đi, chỉ giữ chữ;
// - dòng hỏng (không có mốc hợp lệ, giây >= 60, ...) bị bỏ qua thay vì làm lỗi cả bài;
// - dữ liệu dạng byte (ArrayBuffer/Uint8Array) được giải mã UTF-8, bỏ BOM, và chuẩn hoá Unicode
//   về dạng NFC để chữ tiếng Việt có dấu luôn hiển thị và so khớp đúng.

const TIME_TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/y
const META_TAG = /^\[(ar|ti|al|au|by|length|offset|re|ve|tool|#)\s*:[^\]]*\]$/i
const OFFSET_TAG = /^\[offset\s*:\s*([+-]?\d+)\s*\]$/i
const WORD_TAG = /<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g
export const INSTRUMENTAL_MARK = '♪'

const utf8 = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null

// Chuyển dữ liệu đầu vào thành chuỗi Unicode chuẩn (NFC, không BOM, xuống dòng kiểu \n).
export function decodeLyricsText(input) {
  let text = ''
  if (typeof input === 'string') text = input
  else if (utf8 && input instanceof ArrayBuffer) text = utf8.decode(new Uint8Array(input))
  else if (utf8 && ArrayBuffer.isView(input)) text = utf8.decode(input)
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').normalize('NFC')
}

const fractionToSeconds = (digits) => (digits ? Number(digits) / 10 ** digits.length : 0)

// Đọc các mốc thời gian ở đầu dòng; trả về null khi dòng không bắt đầu bằng mốc hợp lệ.
function readTimeTags(line) {
  const times = []
  let position = 0
  TIME_TAG.lastIndex = 0
  let match
  while ((match = TIME_TAG.exec(line))) {
    const seconds = Number(match[2])
    if (seconds >= 60) return null
    times.push(Number(match[1]) * 60 + seconds + fractionToSeconds(match[3]))
    position = TIME_TAG.lastIndex
  }
  return times.length ? { times, text: line.slice(position) } : null
}

// Trả về mảng { time (giây), text } đã sắp xếp theo thời gian; mảng rỗng khi không có dòng hợp lệ.
export function parseLrc(input) {
  const text = decodeLyricsText(input)
  if (!text.trim()) return []

  let offsetSeconds = 0
  const lines = []
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line) continue
    const offset = OFFSET_TAG.exec(line)
    if (offset) {
      offsetSeconds = Number(offset[1]) / 1000
      continue
    }
    if (META_TAG.test(line)) continue
    const tagged = readTimeTags(line)
    if (!tagged) continue
    const lineText = tagged.text.replace(WORD_TAG, '').replace(/\s+/g, ' ').trim() || INSTRUMENTAL_MARK
    for (const time of tagged.times) lines.push({ time, text: lineText, order: lines.length })
  }

  // [offset:+ms] dương làm lời hiện sớm hơn. Sắp xếp ổn định: dòng cùng mốc giữ thứ tự trong tệp.
  return lines
    .map((line) => ({ ...line, time: Math.max(0, Math.round((line.time - offsetSeconds) * 1000) / 1000) }))
    .sort((a, b) => a.time - b.time || a.order - b.order)
    .map(({ time, text: lineText }) => ({ time, text: lineText }))
}

// Có ít nhất một dòng mang mốc thời gian LRC hợp lệ hay không.
export const hasLrcTimestamps = (input) => parseLrc(input).length > 0
