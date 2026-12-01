import { foldMusicText, keepPlayback, playlistReference, splitKeepPlayback } from '../../../shared/agentMusicIntent.js';
import { resultRef } from '../../../shared/agentWorkflowContract.js';

export const WORKFLOW_ITEMS = [
  { trigger: '/help', description: 'Xem lệnh nhanh và skill', ops: [] },
  { trigger: '/clear', description: 'Xóa cuộc trò chuyện trong phiên', ops: [] },
  { trigger: '/pause', description: 'Tạm dừng bài hiện tại', ops: ['player.setPlayback'] },
  { trigger: '/resume', description: 'Tiếp tục bài hiện tại', ops: ['player.setPlayback'] },
  { trigger: '/next', description: 'Chuyển sang bài tiếp theo', ops: ['player.skip'] },
  { trigger: '/queue', description: 'Xem bài hiện tại và hàng chờ', ops: ['queue.read'] },
  { trigger: '$focus', description: 'Tìm và xếp nhạc để tập trung', ops: ['player.read', 'queue.read', 'catalog.search', 'queue.add'] },
  { trigger: '$playlist', description: 'Tạo playlist riêng tư và thêm bài', ops: ['catalog.search', 'playlist.create', 'playlist.add'] },
  { trigger: '$clean-queue', description: 'Xem trước và bỏ các lần xuất hiện trùng', ops: ['queue.read', 'queue.clean'] },
];

const pathRoots = new Set(['/library', '/search', '/explore', '/charts', '/history', '/following', '/playlists', '/albums', '/artists', '/login', '/']);
const prefixPattern = /^[/$][a-z][a-z-]*(?=\s|$)/iu;

export function composerToken(value, allowEmpty = false) {
  const text = value.trimStart();
  const match = prefixPattern.exec(text);
  if (allowEmpty && (text === '/' || text === '$')) return text;
  if (!match || pathRoots.has(match[0].toLowerCase())) return null;
  return match[0].toLowerCase();
}

export function workflowSuggestions(value, supports = () => true) {
  const token = composerToken(value, true);
  if (!token || value.trimStart().toLowerCase() !== token) return [];
  return WORKFLOW_ITEMS.filter(item => item.trigger.startsWith(token)).map(item => ({
    ...item, available: supports(item.ops),
  }));
}

const getHelp = (token, supports) => WORKFLOW_ITEMS.filter(item => item.trigger[0] === token[0] && supports(item.ops))
  .map(item => item.trigger).join(', ');
const build = (token, constraints, block) => {
  const steps = [];
  const add = (op, args = {}, condition) => {
    const stepId = 's' + (steps.length + 1);
    const dependsOn = steps.length ? [steps.at(-1).stepId] : [];
    for (const value of Object.values(args)) {
      if (value?.stepId && !dependsOn.includes(value.stepId)) dependsOn.push(value.stepId);
    }
    steps.push({ stepId, op, args, dependsOn, ...(condition ? { condition } : {}) });
    return stepId;
  };
  block(add);
  return { trigger: token, intent: { source: { provider: token[0] === '/' ? 'local_command' : 'local_skill' }, constraints, steps } };
};

function musicSelection(input) {
  const counts = [...input.matchAll(/(?:^|[\s,;])([+-]?\d+(?:\.\d+)?)\s*bài(?=\s|[,.]|$)/giu)];
  const values = new Set(counts.map(match => Number(match[1])));
  const limit = values.size ? [...values][0] : 5;
  if (values.size > 1) return { error: 'Bạn muốn lấy bao nhiêu bài? Có nhiều số lượng trong yêu cầu.' };
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) return { error: 'Chọn số lượng từ 1 đến 20 bài.' };
  const query = input.replace(/(?:^|[\s,;])[+-]?\d+(?:\.\d+)?\s*bài(?=\s|[,.]|$)/giu, ' ').replace(/^[\s,;]+|[\s,;]+$/gu, '');
  const instrumental = /không lời|instrumental/iu.test(query);
  const genre = /indie việt/iu.test(query) ? 'indie Việt' : undefined;
  if (instrumental && /có lời/iu.test(query)) return { error: 'Bạn muốn nhạc không lời hay nhạc có lời?' };
  return { query, limit, ...(instrumental ? { instrumental: true } : {}), ...(genre ? { genre } : {}) };
}

function focus(args) {
  const keep = keepPlayback(args);
  const startPattern = /(?:phát|bật)\s+bài\s+đầu(?:\s+tiên)?(?:\s+ngay)?/iu;
  let remaining = splitKeepPlayback(args);
  const start = startPattern.test(remaining);
  if (keep && start) return { error: 'Bạn muốn giữ bài đang phát hay phát bài đầu tiên?' };
  remaining = remaining.replace(startPattern, '').trim();
  if ([...remaining.matchAll(/(?:^|[,;]\s*)từ\s+playlist\b/giu)].length > 1) {
    return { error: 'Hãy chọn một playlist làm nguồn.' };
  }
  const source = /(?:^|[,;]\s*)từ\s+playlist\s+("([^"]+)"|“([^”]+)”|[^,;]+)/iu.exec(remaining);
  if (!source && /(?:^|[,;]\s*)từ\s+playlist/iu.test(remaining)) return { error: 'Nhập tên hoặc liên kết playlist làm nguồn.' };
  if (source) remaining = remaining.replace(source[0], '').trim();
  const { query, error, ...selection } = musicSelection(remaining);
  if (error) return { error };
  const { instrumental, genre } = selection;
  const constraints = { ...(keep ? { keepCurrentPlayback: true } : {}), ...(instrumental ? { instrumental } : {}), ...(genre ? { genre } : {}) };
  return build('$focus', constraints, add => {
    add('player.read');
    add('queue.read');
    const read = source
      ? add('playlist.get', { playlistId: playlistReference(source[2] || source[3] || source[1]), selection: { ...selection, ...(query ? { query } : {}) } })
      : add('catalog.search', { ...selection, mode: 'semantic', entityType: 'tracks', query: query || 'nhạc để tập trung học bài' });
    add('queue.add', { tracks: resultRef(read, 'tracks') });
    if (!keep) add('player.play', { queuePolicy: 'preserve_upcoming', track: resultRef(read, 'track_at', 1) }, start ? undefined : 'no_loaded_track');
  });
}

function playlist(args) {
  const match = /^(?:"([^"]+)"|“([^”]+)”|([^",“”]+?))(?:\s*,\s*(.*))?$/u.exec(args);
  const title = (match?.[1] || match?.[2] || match?.[3] || '').trim();
  if (!title || Array.from(title).length > 80) return { error: 'Nhập tên playlist từ 1 đến 80 ký tự trước dấu phẩy.' };
  if (/(?:^|,)\s*(?:công khai|public|chia sẻ)(?:\s*,|$)/iu.test(match[4] || '')) {
    return { error: '$playlist tạo playlist riêng tư. Nếu muốn đổi quyền, hãy gửi yêu cầu riêng để xem trước.' };
  }
  const { query, error, ...selection } = musicSelection(match[4] || '');
  if (error) return { error };
  const { instrumental, genre } = selection;
  return build('$playlist', { ...(instrumental ? { instrumental } : {}), ...(genre ? { genre } : {}) }, add => {
    const source = query ? add('catalog.search', { ...selection, query, mode: genre || instrumental ? 'semantic' : 'metadata', entityType: 'tracks' })
      : add('catalog.discover', { view: 'personalized', limit: selection.limit });
    const created = add('playlist.create', { title, visibility: 'Private' });
    add('playlist.add', { playlist: resultRef(created, 'playlist_id'), tracks: resultRef(source, 'tracks') });
  });
}

export function parseWorkflowInput(value, supports = () => true) {
  const prompt = value.trim();
  if (prompt === '/' || prompt === '$') {
    return { error: 'Hãy chọn một mục rồi gửi.', choices: getHelp(prompt, supports) };
  }
  const token = composerToken(prompt);
  if (!token) return null;
  const args = prompt.slice(token.length).trim();
  const item = WORKFLOW_ITEMS.find(entry => entry.trigger === token);
  const choices = getHelp(token, supports);
  if (!item || !supports(item.ops)) {
    return { error: !item ? 'Không có mục ' + token + '.' : token + ' hiện chưa khả dụng.', choices };
  }
  if (token.startsWith('/') && args) return { error: token + ' không nhận tham số.', choices };
  if (token === '/help' || token === '/clear') return { local: token };
  let result;
  switch (token) {
    case '/pause':
    case '/resume':
      return build(token, {}, add => add('player.setPlayback', { state: token === '/pause' ? 'paused' : 'playing' }));
    case '/next':
      return build(token, {}, add => add('player.skip', { direction: 'next' }));
    case '/queue':
      return build(token, {}, add => add('queue.read'));
    case '$focus':
      result = focus(args);
      break;
    case '$playlist':
      result = playlist(args);
      break;
    case '$clean-queue':
      if (args && !/^(?:bo bai trung(?:,\s*giu lan xuat hien dau tien)?|giu lan xuat hien dau tien)$/u.test(foldMusicText(args))) {
        return { error: '$clean-queue chỉ hỗ trợ bỏ bài trùng và giữ lần xuất hiện đầu tiên.', choices };
      }
      return build(token, {}, add => {
        add('queue.read');
        add('queue.clean', { policy: 'keep_first' });
      });
    default:
      return null;
  }
  return result.error ? { ...result, choices } : result;
}
