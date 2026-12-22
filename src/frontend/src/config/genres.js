// Owner-approved application taxonomy. Legacy database text is not rewritten.
// `aliases` are the spellings found in the catalog that mean the genre; they match the
// backend taxonomy in src/backend/services/homeChartService.js (GENRE_TAXONOMY).
export const genres = [
  { id: 'vpop', name: 'V-Pop', cover: 'rose', description: 'Những bản hit Việt được nghe nhiều nhất.', aliases: ['V-Pop', 'VPop', 'Viet Pop', 'Vietnamese Pop', 'Nhạc Trẻ'] },
  { id: 'indie', name: 'Indie Việt', cover: 'night', description: 'Giai điệu mộc, lời ca nhiều câu chuyện.', aliases: ['Indie', 'Indie Việt', 'Vietnamese Indie'] },
  { id: 'rnb', name: 'R&B / Soul', cover: 'violet', description: 'Mềm mại, tình cảm và đầy groove.', aliases: ['R&B', 'RnB', 'R&B / Soul', 'RnB / Soul', 'Soul', 'Soul-RnB', 'Soul / R&B', 'Rhythm and Blues'] },
  { id: 'lofi', name: 'Lofi', cover: 'ocean', description: 'Beat chậm, ít lời, hợp để tập trung.', aliases: ['Lofi', 'Lo-fi', 'Lo fi'] },
  { id: 'ballad', name: 'Ballad', cover: 'sunset', description: 'Những bản tình ca nhẹ nhàng.', aliases: ['Ballad'] },
  { id: 'chill', name: 'Chill / Focus', cover: 'forest', description: 'Âm thanh tối giản cho giờ làm việc.', aliases: ['Chill', 'Chill / Focus', 'Focus'] },
];
export const genreName=id=>genres.find(genre=>genre.id===id)?.name ?? id ?? 'Chưa có thể loại';
