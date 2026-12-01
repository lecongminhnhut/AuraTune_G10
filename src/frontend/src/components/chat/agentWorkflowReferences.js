import { foldMusicText } from '../../../../shared/agentMusicIntent.js';
import { matchesCatalogFilters, workflowTrack } from './agentCatalogAdapter.js';
import { workflowClarification, workflowProblem } from './agentWorkflowRunner.js';
import { searchMetadata } from '../../services/searchApi.js';

export function updateWorkflowReferences(previous, evidence, definition) {
  if (evidence.kind === 'catalog') {
    return { ...previous, items: evidence.items };
  }
  if (evidence.kind === 'playlist' && definition?.op === 'playlist.create') {
    return { ...previous, created: evidence.playlistId };
  }
  if (evidence.kind === 'history') return { ...previous, history: evidence.entries.map(entry => entry.entryId) };
  return previous;
}

export async function resolveWorkflowTrack(ref, input, getPlayer, getTrack = workflowTrack) {
  let id = ref;
  const items = input.startContext.references?.items?.filter(item => item.entityType === 'track') ?? [];
  if (ref.startsWith('ref:track:ordinal:')) {
    const position = Number(ref.split(':').at(-1));
    id = items[position - 1]?.id;
  }
  if (ref.startsWith('ref:track:name:')) {
    id = await resolveNamedCatalogId('ref:catalog:name:' + ref.slice('ref:track:name:'.length), 'track', input);
  }
  if (ref === 'ref:track:current') {
    const original = input.startContext.player?.track;
    const current = getPlayer().readAgentPlayer().track;
    const suggested = items.length === 1 ? items[0] : null;
    if (original && suggested && original.id !== suggested.id) {
      const choices = [
        { choiceId: String(original.id), label: original.title },
        { choiceId: suggested.id, label: suggested.label },
      ];
      if (!choices.some(choice => choice.choiceId === input.choiceId)) {
        throw workflowClarification('Bạn muốn bài trong kết quả hay bài đang phát?', choices);
      }
      id = input.choiceId;
    } else {
      id = original ? String(original.id) : suggested?.id;
    }
    if (original && current?.id !== original.id && id === original.id) {
      const choiceId = 'keep-track:' + id + ':' + (current?.id ?? 'none');
      if (input.choiceId !== choiceId) {
        throw workflowClarification('Bài đang phát đã đổi. Bạn còn muốn dùng bài lúc gửi yêu cầu không?',
          [{ choiceId, label: original.title }]);
      }
    }
  }
  if (!id) throw workflowProblem('Hãy chọn lại bài trong kết quả vừa hiển thị.', 'MISSING_REFERENCE');
  const track = await getTrack(id, input);
  if (!track) throw workflowProblem('Bài được nhắc đến đã thay đổi hoặc không còn khả dụng. Hãy chọn lại.', 'STALE_REFERENCE');
  if (input.plan && !matchesCatalogFilters(track, input.plan.constraints)) {
    throw workflowProblem('Catalog vừa thay đổi và không còn xác nhận bài này đáp ứng bộ lọc.', 'MISSING_FILTER_EVIDENCE');
  }
  return track;
}

export async function resolveNamedCatalogId(reference, kind, input) {
  if (reference === 'ref:artist:current') {
    const track = input.startContext.player?.track;
    const playbackId = track?.artistId ?? track?.artist_id;
    const items = input.startContext.references?.items?.filter(item => item.entityType === 'artist') || [];
    const suggestion = items.length === 1 ? items[0] : null;
    const choices = [
      ...(playbackId ? [{ choiceId: String(playbackId), label: track.artist }] : []),
      ...(suggestion && suggestion.id !== playbackId ? [{ choiceId: suggestion.id, label: suggestion.label }] : []),
    ];
    if (choices.length > 1 && !choices.some(choice => input.choiceId === choice.choiceId)) {
      throw workflowClarification('Bạn muốn nghệ sĩ nào?', choices);
    }
    const id = input.choiceId || choices[0]?.choiceId;
    if (!id) throw workflowProblem('Hãy chọn nghệ sĩ trước.', 'MISSING_REFERENCE');
    return id;
  }
  if (!reference?.startsWith('ref:catalog:name:')) return reference;
  const name = reference.slice('ref:catalog:name:'.length);
  const response = await searchMetadata({ q: name, type: kind + 's', limit: 50 }, { signal: input.signal });
  const matching = (response.data || []).filter(row => foldMusicText(row.title || row.name || '') === foldMusicText(name));
  const choices = [...new Map(matching.filter(row => row.id != null).map(row => [
    String(row.id), { choiceId: String(row.id), label: (row.title || row.name) + ' · ' + (row.artist || row.owner_name || String(row.id)) },
  ])).values()];
  if (!choices.length) throw workflowProblem('Không tìm thấy mục phù hợp trong catalog.', 'NO_CATALOG_MATCH');
  if (choices.length > 1 && !choices.some(choice => choice.choiceId === input.choiceId)) {
    throw workflowClarification('Có nhiều mục cùng tên. Bạn muốn dùng mục nào?', choices);
  }
  return choices.length === 1 ? choices[0].choiceId : input.choiceId;
}

export function workflowPlaylistId(reference, references, origin = globalThis.location?.origin) {
  if (reference === 'ref:playlist:last') {
    if (references?.created) return references.created;
    throw workflowProblem('Chưa có playlist vừa tạo trong cuộc trò chuyện này.', 'MISSING_REFERENCE');
  }
  if (reference.startsWith('ref:playlist:link:')) {
    let url;
    try { url = new URL(reference.slice('ref:playlist:link:'.length), origin); } catch { /* invalid URL */ }
    const id = url?.origin === origin && /^\/(?:playlist|playlists)\/([A-Za-z0-9_-]+)\/?$/u.exec(url.pathname)?.[1];
    if (!id) throw workflowProblem('Hãy dùng liên kết playlist của AuraTune.', 'UNAVAILABLE_PLAYLIST');
    return id;
  }
  return reference;
}

export function matchingPlaylistName(ref, entries) {
  const folded = foldMusicText(ref.slice('ref:playlist:name:'.length));
  return [...new Map(entries.filter(item => foldMusicText(item.title ?? item.name ?? '') === folded)
    .map(item => [String(item.id ?? item.playlist_id), item])).values()];
}
