// Owner-approved application taxonomy. Legacy database text is not rewritten.
// `aliases` are the spellings found in the catalog that mean the genre; they match the
// backend taxonomy in src/backend/services/homeChartService.js (GENRE_TAXONOMY).
export const genres = [
  { id: 'vpop', name: 'V-Pop', cover: 'rose', artwork: '/artwork/genres/vpop.webp', accent: '#f358a7', description: 'Những bản hit Việt được nghe nhiều nhất.', aliases: ['V-Pop', 'VPop', 'Viet Pop', 'Vietnamese Pop', 'Nhạc Trẻ'] },
  { id: 'indie', name: 'Indie Việt', cover: 'night', artwork: '/artwork/genres/indie.webp', accent: '#d4ab88', description: 'Giai điệu mộc, lời ca nhiều câu chuyện.', aliases: ['Indie', 'Indie Việt', 'Vietnamese Indie'] },
  { id: 'rnb', name: 'R&B / Soul', cover: 'violet', artwork: '/artwork/genres/rnb.webp', accent: '#c29bed', description: 'Mềm mại, tình cảm và đầy groove.', aliases: ['R&B', 'RnB', 'R&B / Soul', 'RnB / Soul', 'Soul', 'Soul-RnB', 'Soul / R&B', 'Rhythm and Blues'] },
  { id: 'lofi', name: 'Lofi', cover: 'ocean', artwork: '/artwork/genres/lofi.webp', accent: '#79cac5', description: 'Beat chậm, ít lời, hợp để tập trung.', aliases: ['Lofi', 'Lo-fi', 'Lo fi'] },
  { id: 'ballad', name: 'Ballad', cover: 'sunset', artwork: '/artwork/genres/ballad.webp', accent: '#ffae71', description: 'Những bản tình ca nhẹ nhàng.', aliases: ['Ballad'] },
  { id: 'chill', name: 'Chill / Focus', cover: 'forest', artwork: '/artwork/genres/chill.webp', accent: '#8fd1ad', description: 'Âm thanh tối giản cho giờ làm việc.', aliases: ['Chill', 'Chill / Focus', 'Focus'] },
];
export const genreName=id=>genres.find(genre=>genre.id===id)?.name ?? id ?? 'Chưa có thể loại';
