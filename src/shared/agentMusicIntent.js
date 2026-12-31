import { resultRef } from './agentWorkflowContract.js';

export const foldMusicText = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim();
export const normalizeMusicName = value => value.normalize('NFC').toLowerCase().trim();
const keepPattern = /(?:giữ(?: nguyên)? bài (?:đang phát|hiện tại)|(?:đừng|không) (?:đổi|chuyển)(?: bài)?(?: đang phát)?|(?:đừng|không) (?:bật|phát)(?: (?:bài|nhạc)(?: đầu(?: tiên)?(?: ngay)?)?)?)/iu;

export function keepPlayback(text) {
  return keepPattern.test(text);
}

export function splitKeepPlayback(text) {
  return text.replace(new RegExp(keepPattern.source, 'giu'), '').replace(/[\s,;.]+$/u, '').trim();
}

export function playlistReference(input) {
  const value = input.trim().replace(/^["“]|["”]$/gu, '');
  if (foldMusicText(value) === 'vua tao') return 'ref:playlist:last';
  if (/^(?:https?:\/\/|\/)/iu.test(value)) return 'ref:playlist:link:' + value;
  return value ? 'ref:playlist:name:' + value : '';
}

function ordinal(text) {
  const match = /^(?:bai )?(?:thu )?(dau(?: tien)?|nhat|mot|hai|ba|tu|bon|nam|[1-9]\d?)$/u.exec(foldMusicText(text));
  if (!match) return null;
  return Number(match[1]) || ({ dau: 1, 'dau tien': 1, nhat: 1, mot: 1, hai: 2, ba: 3, tu: 4, bon: 4, nam: 5 })[match[1]];
}

function trackReference(text) {
  const folded = foldMusicText(text);
  if (/^(?:bai )?(?:nay|dang phat|hien tai)$/u.test(folded)) return 'ref:track:current';
  const index = /^(?:bai )?(?:thu |dau)/u.test(folded) && ordinal(text);
  return index ? 'ref:track:ordinal:' + index : null;
}

function namedTrack(text) {
  const quotedTitle = /^(?:"([^"]+)"|“([^”]+)”)$/u.exec(text.trim());
  if (quotedTitle) return { title: (quotedTitle[1] ?? quotedTitle[2]).trim() || text };
  const match = /^(.+)\s+của\s+(?:(?:nghệ sĩ|ca sĩ)\s+)?(.+)$/iu.exec(text);
  const omitQuotes = value => value.trim().replace(/^["“]|["”]$/gu, '').trim();
  const title = omitQuotes(match?.[1] ?? text);
  const artist = match && omitQuotes(match[2]);
  return artist && title ? { title, artist } : { title: text };
}

// Descriptions on the suggestion chips name a mood or activity, not a track.
const describesMusic = text => /^(?:nhạc (?:năng lượng|thư giãn|chill)|(?:nhạc |lo-?fi )?chill để .+)$/iu.test(text);
const broadPlayback = /^(?:bat|phat|mo) (?:nhac|vai bai|gi do cho minh nghe)(?: di)?$|^cho minh nghe (?:nhac|vai bai)(?: di)?$|^chon nhac roi phat giup minh$|^chon vai bai cho minh nghe(?: di)?$/u;

export function resolveMusicIntent(input) {
  const text = input.trim().replace(/[.?!]+$/u, '');
  const trimmed = splitKeepPlayback(text);
  const folded = foldMusicText(trimmed);
  const constraints = keepPlayback(text) ? { keepCurrentPlayback: true } : {};
  const steps = [];
  const add = (op, args = {}) => {
    const stepId = 's' + (steps.length + 1);
    const deps = steps.length ? [steps.at(-1).stepId] : [];
    for (const value of Object.values(args)) {
      if (value?.stepId && !deps.includes(value.stepId)) deps.push(value.stepId);
    }
    steps.push({ stepId, op, args, dependsOn: deps });
    return stepId;
  };
  const search = (query, entityType = 'tracks', selection = {}) => {
    const instrumental = /(?:không lời|instrumental)/iu.test(query);
    if (instrumental) constraints.instrumental = true;
    return add('catalog.search', {
      mode: instrumental ? 'semantic' : 'metadata', query, limit: 5, entityType,
      ...(instrumental ? { instrumental: true } : {}), ...selection,
    });
  };
  const findTrack = target => {
    const { title, artist } = namedTrack(target);
    if (artist) return add('catalog.search', { mode: 'metadata', query: title, artist, limit: 1, entityType: 'tracks' });
    return search(title, 'tracks', { limit: 1 });
  };
  const pick = step => resultRef(step, 'track_at', 1);
  const queue = tracks => add('queue.add', { tracks });
  const play = track => add('player.play', { track, queuePolicy: 'preserve_upcoming' });
  const playlist = (value) => playlistReference(value);
  const done = () => steps.length && !steps.some(step => constraints.keepCurrentPlayback &&
    (/^player\.(?:play|skip|setPlayback)$/u.test(step.op) || step.op === 'history.replay' ||
      step.op === 'catalog.collection' && step.args.action === 'play')) ? { constraints, steps } : null;
  const named = value => 'ref:catalog:name:' + value.trim();
  const songName = value => trackReference(value) || 'ref:track:name:' + value.replace(/^bài(?: hát)?\s+/iu, '').trim();
  const collect = (rawKind, rawId, action) => {
    const kind = foldMusicText(rawKind) === 'nghe si' ? 'artist' : foldMusicText(rawKind);
    const id = kind === 'playlist' ? playlist(rawId) : named(rawId);
    return add('catalog.collection', { kind, id, action });
  };

  if (broadPlayback.test(folded) || folded === 'bat nhac len') {
    play(pick(add('catalog.discover', { view: 'personalized' })));
    return done();
  }
  if (/^(?:bai (?:dang phat|nay) la gi|dang nghe gi)$/u.test(folded)) return add('player.read') && done();
  if (/^(?:xoa (?:het |tat ca )?(?:bai trong )?hang cho|clear queue)$/u.test(folded)) return add('queue.clear') && done();
  if (/^(?:xem|hien|cho (?:minh |toi )?xem) hang cho$/u.test(folded)) return add('queue.read') && done();
  if (/^xem thu vien$/u.test(folded)) return add('library.list') && done();
  if (/^(?:xem|liet ke) (?:cac |danh sach )?playlist$/u.test(folded)) return add('playlist.list') && done();
  if (/^(?:xem|hien) (?:lich su nghe|bai da nghe)$/u.test(folded)) return add('history.list') && done();
  const replay = /^(?:phat lai|nghe lai) (?:muc|bai) (?:thu )?(.+?) (?:trong|tu) lich su(?: nghe)?$/u.exec(folded);
  if (replay && ordinal(replay[1])) return add('history.replay', { entryId: 'ref:history:ordinal:' + ordinal(replay[1]) }) && done();
  const destination = /^(?:mo|den|di den) (trang chu|tim kiem|kham pha|bang xep hang|thu vien|dang theo doi|lich su nghe)$/u.exec(folded);
  if (destination) {
    const route = { 'trang chu': 'home', 'tim kiem': 'search', 'kham pha': 'explore',
      'bang xep hang': 'charts', 'thu vien': 'library', 'dang theo doi': 'following', 'lich su nghe': 'history' }[destination[1]];
    return add('navigation.open', { destination: route }) && done();
  }
  const bulkOrder = /^sắp xếp (hàng chờ|playlist .+?) theo thứ tự\s+(\d+(?:\s*,\s*\d+)+)$/iu.exec(trimmed);
  if (bulkOrder) {
    const positions = bulkOrder[2].split(/\s*,\s*/u).map(Number);
    if (new Set(positions).size !== positions.length || positions.includes(0) || positions.length > 50) return null;
    if (foldMusicText(bulkOrder[1]) === 'hang cho') {
      return add('queue.reorder', { occurrenceIds: positions.map(index => 'ref:queue:ordinal:' + index) }) && done();
    }
    return add('playlist.reorder', { playlistId: playlist(bulkOrder[1].slice(9)),
      tracks: positions.map(index => 'ref:member:ordinal:' + index) }) && done();
  }
  const discovery = /^(?:kham pha|xem) (nhac moi|bai moi|bang xep hang|nhac thinh hanh|de xuat ca nhan)$/u.exec(folded);
  if (discovery) {
    const view = ['nhac moi', 'bai moi'].includes(discovery[1]) ? 'new_releases'
      : discovery[1] === 'de xuat ca nhan' ? 'personalized' : 'charts';
    return add('catalog.discover', { view }) && done();
  }
  const genre = /^(?:khám phá|gợi ý)\s+(?:nhạc\s+)?thể loại\s+(.+)$/iu.exec(trimmed);
  if (genre) return add('catalog.discover', { view: 'genre', query: genre[1].trim() }) && done();
  const mood = /^(?:gợi ý|đề xuất|tìm nhạc) (?:theo tâm trạng|cho tâm trạng)\s+(.+)$/iu.exec(trimmed);
  if (mood) return add('catalog.discover', { view: 'mood', query: mood[1].trim() }) && done();

  let precedingSearch = null;
  const compoundSearch = /^(?:tìm(?: kiếm)?)\s+và\s+thêm\s+(.+?)\s+vào\s+(?:cuối\s+)?hàng\s+chờ$/iu.exec(trimmed);
  if (compoundSearch) {
    queue(resultRef(search(compoundSearch[1]), 'tracks'));
    return done();
  }
  for (const part of trimmed.split(/\s*(?:[,;]\s*(?:rồi|sau đó|tiếp theo)?|\s+(?:rồi|sau đó|tiếp theo)\s+)\s*/iu)) {
    const clause = part.trim();
    if (!clause || /(?:đừng|không (?:phát|thêm|xóa|tạo|sửa|lưu|thích))\s/iu.test(clause)) return null;
    const normalized = foldMusicText(clause);
    let match;
    if (/^(?:tam dung|dung lai|pause)(?: nhac)?$/u.test(normalized)) add('player.setPlayback', { state: 'paused' });
    else if (/^(?:tiep tuc|phat tiep|resume)(?: phat| nhac)?$/u.test(normalized)) add('player.setPlayback', { state: 'playing' });
    else if (/^(?:chuyen bai|next|qua bai|bai tiep)$/u.test(normalized)) add('player.skip', { direction: 'next' });
    else if (/^(?:quay lai|previous|bai truoc)$/u.test(normalized)) add('player.skip', { direction: 'previous' });
    else if ((match = /^(?:dat )?(?:am luong|volume)(?: ve| thanh)? (\d{1,3})\s*%?$/u.exec(normalized)) && Number(match[1]) <= 100) {
      add('player.volume', { percent: Number(match[1]) });
    } else if ((match = /^tìm (?:nhạc |bài hát )?(?:theo lời|có câu hát)\s+(.+)$/iu.exec(clause))) {
      precedingSearch = search(match[1], 'tracks', { mode: 'lyrics' });
    } else if ((match = /^tìm (?:cho (?:mình|tôi) )?(?:mấy|vài|một số) bài (.+)$/iu.exec(clause))) {
      precedingSearch = search(match[1], 'tracks', { mode: 'semantic' });
    } else if ((match = /^gợi ý\s+(.+)$/iu.exec(clause))) {
      precedingSearch = search(match[1], 'tracks', { mode: 'semantic' });
    } else if ((match = /^(?:tìm(?: kiếm)?|kiếm)\s+(?:(bài hát|bài|nghệ sĩ|album|playlist)\s+)?(.+)$/iu.exec(clause))) {
      const entity = { 'nghe si': 'artists', album: 'albums', playlist: 'playlists' }[foldMusicText(match[1] || '')];
      precedingSearch = search(match[2], entity || 'tracks');
    } else if (/^thêm (?:vào (?:cuối )?)?hàng chờ$/iu.test(clause) && precedingSearch) {
      queue(resultRef(precedingSearch, 'tracks'));
    } else if ((match = /^thêm (?:các bài trong\s+)?(playlist|album|nghệ sĩ)\s+(.+?)\s+vào (?:cuối )?hàng chờ$/iu.exec(clause))) {
      collect(match[1], match[2], 'queue');
    } else if ((match = /^thêm (.+?) vào (?:cuối )?hàng chờ$/iu.exec(clause))) {
      const target = match[1].replace(/^bài(?: hát)?\s+/iu, '');
      const ref = trackReference(match[1]);
      if (describesMusic(target)) {
        queue(resultRef(search(target, 'tracks', { mode: 'semantic' }), 'tracks'));
      } else queue(ref ? [ref] : resultRef(findTrack(target), 'tracks'));
    } else if ((match = /^(?:xếp|đặt)\s+(.+?)\s+phát tiếp theo$/iu.exec(clause))) {
      add('queue.playNext', { track: songName(match[1]) });
    } else if ((match = /^xóa (?:bài|mục) (?:thứ )?(.+?) khỏi hàng chờ$/iu.exec(clause)) && ordinal(match[1])) {
      add('queue.remove', { occurrenceIds: ['ref:queue:ordinal:' + ordinal(match[1])] });
    } else if ((match = /^chuyển (?:bài|mục) (?:thứ )?(.+?) (?:đến|về|sang) vị trí (\d+)(?: trong hàng chờ)?$/iu.exec(clause)) &&
        ordinal(match[1]) && Number(match[2]) > 0) {
      add('queue.move', { occurrenceId: 'ref:queue:ordinal:' + ordinal(match[1]), to: Number(match[2]) });
    } else if ((match = /^(?:xem )?(?:link|liên kết|danh sách bài của)\s+(playlist|album|nghệ sĩ)\s+(.+)$/iu.exec(clause))) {
      collect(match[1], match[2], normalized.includes('danh sach bai') ? 'tracks' : 'link');
    } else if ((match = /^(phát|mở|xem|kiểm tra)\s+(playlist|album|nghệ sĩ)\s+(.+)$/iu.exec(clause))) {
      const verb = foldMusicText(match[1]);
      if (verb === 'mo') {
        const kind = foldMusicText(match[2]) === 'nghe si' ? 'artist' : foldMusicText(match[2]);
        add('navigation.open', { destination: kind, entityId: kind === 'playlist' ? playlist(match[3]) : named(match[3]) });
      } else collect(match[2], match[3], verb === 'phat' ? 'play' : 'details');
    } else if ((match = /^(?:phát|bật|mở|nghe)\s+(?:bài(?: hát)?\s+)?(.+)$/iu.exec(clause))) {
      const index = ordinal(match[1]);
      const artist = /^nhạc của(?: (.+))?$/iu.exec(match[1]);
      if (artist && !/(?:^|\s)của\s/iu.test(artist[1] || '')) {
        const name = artist[1]?.replace(/^(?:nghệ sĩ|ca sĩ)(?:\s+|$)/iu, '').trim();
        if (!name) return null;
        collect('nghệ sĩ', name, 'play');
      } else if (describesMusic(match[1])) {
        play(pick(search(match[1], 'tracks', { mode: 'semantic' })));
      } else if (precedingSearch && index) {
        play(resultRef(precedingSearch, 'track_at', index));
      } else {
        const ref = trackReference('bài ' + match[1]);
        play(ref || pick(findTrack(match[1])));
      }
    } else if ((match = /^(bỏ thích|thích)\s+(bài .+)$/iu.exec(clause))) {
      add('library.like', { songId: songName(match[2]), liked: foldMusicText(match[1]) === 'thich' });
    } else if ((match = /^thêm\s+(?:(\d+|hai|ba|bốn|năm)\s+bài\s+)?(.+?)\s+vào playlist\s+(.+)$/iu.exec(clause))) {
      const titles = match[1] ? match[2].split(/\s+và\s+/iu) : [match[2]];
      if (match[1] && titles.length !== ordinal(match[1])) return null;
      add('playlist.add', { playlist: playlist(match[3]), tracks: titles.map(songName) });
    } else if ((match = /^tạo playlist\s+(.+)$/iu.exec(clause))) {
      add('playlist.create', { title: match[1].trim().replace(/^["“]|["”]$/gu, ''), visibility: 'Private' });
    } else if ((match = /^đổi tên playlist\s+(.+?)\s+thành\s+(.+)$/iu.exec(clause))) {
      add('playlist.edit', { playlistId: playlist(match[1]), title: match[2].trim() });
    } else if ((match = /^(?:đổi|sửa) mô tả playlist\s+(.+?)\s+thành\s+(.+)$/iu.exec(clause))) {
      add('playlist.edit', { playlistId: playlist(match[1]), description: match[2].trim() });
    } else if ((match = /^xóa (?:bài\s+)?(.+?)\s+khỏi playlist\s+(.+)$/iu.exec(clause))) {
      add('playlist.remove', { playlistId: playlist(match[2]), tracks: match[1].split(/\s+và\s+/iu).map(songName) });
    } else if ((match = /^đổi playlist\s+(.+?)\s+sang\s+(công khai|riêng tư)$/iu.exec(clause))) {
      add('playlist.visibility', { playlistId: playlist(match[1]), status: foldMusicText(match[2]) === 'cong khai' ? 'Public' : 'Private' });
    } else if ((match = /^xóa playlist\s+(.+)$/iu.exec(clause))) {
      add('playlist.delete', { playlistId: playlist(match[1]) });
    } else if ((match = /^lưu playlist\s+(.+)$/iu.exec(clause))) {
      add('library.bookmark', { playlistId: playlist(match[1]) });
    } else if ((match = /^(lưu|bỏ lưu) album\s+(.+)$/iu.exec(clause))) {
      add('library.saveAlbum', { albumId: named(match[2]), saved: foldMusicText(match[1]) === 'luu' });
    } else if ((match = /^(theo dõi|bỏ theo dõi) (?:nghệ sĩ|ca sĩ)\s+(.+)$/iu.exec(clause))) {
      add('library.followArtist', { artistId: foldMusicText(match[2]) === 'nay' ? 'ref:artist:current' : named(match[2]),
        followed: foldMusicText(match[1]) === 'theo doi' });
    } else {
      return null;
    }
  }
  return done();
}
