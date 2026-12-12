import React, { useEffect, useRef } from 'react';
import { Link } from '../../utils/navigation.jsx';
import MarkdownRenderer from './MarkdownRenderer.jsx';
import { listenerPath } from '../../utils/listenerRoutes.js';
import PlaylistCard from '../playlist/PlaylistCard.jsx';

const stepLabels = {
  pending: 'Chưa chạy', running: 'Đang chạy', completed: 'Đã xác minh',
  waiting_for_confirmation: 'Chờ xác nhận', waiting_for_clarification: 'Chờ lựa chọn',
  failed: 'Lỗi', unverified: 'Chưa xác minh', stopped: 'Đã dừng',
};

export default function AgentWorkflowProgress({ entry, onControl, onPlanningRetry, onPlayPlaylist, isPlaying, currentPlaylistId, visible, store }) {
  const cancelButton = useRef(null);
  useEffect(() => {
    if (entry.pending && visible) cancelButton.current?.focus({ preventScroll: true });
  }, [entry.pending?.preview?.previewId, visible]);
  const identity = { workflowId: entry.id, stepId: entry.pending?.stepId, previewId: entry.pending?.preview?.previewId };
  return (
    <section aria-label="Tiến độ yêu cầu" className="space-y-2 [overflow-wrap:anywhere]">
      {entry.status === 'planning' && <p role="status" className="text-violet-200">Đang lập kế hoạch…</p>}
      {entry.source && (
        <p className="text-zinc-400" data-provider={entry.source.provider} data-model={entry.source.model} data-response-id={entry.source.responseId}>
          {entry.source.provider}{entry.source.model ? ' · ' + entry.source.model : ''}
          {entry.source.reason ? ' · ' + entry.source.reason : ''}
        </p>
      )}
      {entry.text && <MarkdownRenderer content={entry.text} />}
      <ol className="space-y-1">
        {Object.entries(entry.steps).map(([stepId, step]) => {
          const evidence = step.verified;
          const playlist = evidence?.kind === 'playlist' && {
            title: evidence.title || store.findPlaylistById?.(evidence.playlistId)?.title || 'Playlist',
            id: evidence.playlistId, cover: 'aurora', trackIds: evidence.trackIds || [], count: evidence.trackIds?.length || 0,
          };
          return (
          <li key={stepId} data-step={stepId} data-status={step.status}>
            <span className={step.status === 'failed' || step.status === 'unverified' ? 'text-rose-300' : 'text-sky-200'}>
              {stepLabels[step.status]}
            </span>
            {' · '}{step.summary}
            {step.verified?.kind === 'catalog' && step.verified.items.map(item => {
              const path = listenerPath(item.entityType, item.id);
              return path ? <Link key={path} className="ml-2 text-sky-200 underline" to={path}>{item.label}</Link> : null;
            })}
            {playlist && (
              <div className="font-sans">
                <Link className="text-sky-200 underline" to={'/playlist/' + encodeURIComponent(playlist.id)}>Mở playlist</Link>
                {onPlayPlaylist && playlist.count > 0 && <PlaylistCard playlist={playlist} compact showRecommendationLabel={false}
                  isPlaying={isPlaying && currentPlaylistId === playlist.id} onPlayPlaylist={onPlayPlaylist} />}
              </div>
            )}
            {step.choices?.map(choice => (
              <button key={choice.choiceId} type="button" className="ml-2 text-sky-200 underline"
                onClick={() => onControl({ workflowId: entry.id, stepId, decision: 'resolve', choiceId: choice.choiceId })}>
                {choice.label}
              </button>
            ))}
            {step.retryable && entry.status === 'finished' && (
              <button type="button" className="ml-2 text-sky-200 underline"
                onClick={() => onControl({ workflowId: entry.id, stepId, decision: 'retry' })}>Thử lại bước này</button>
            )}
          </li>
          );
        })}
      </ol>
      {entry.pending && (
        <div aria-label="Xem trước thay đổi" className="rounded-md border border-amber-300/30 px-3 py-2 text-amber-100">
          <p>Trước · {entry.pending.preview.before}</p>
          <p>Sau · {entry.pending.preview.after}</p>
          <div className="mt-2 flex gap-3">
            <button type="button" ref={cancelButton} className="underline"
              onClick={() => onControl({ ...identity, decision: 'cancel' })}>Hủy</button>
            <button type="button" className="underline"
              onClick={() => onControl({ ...identity, decision: 'confirm' })}>Xác nhận</button>
          </div>
        </div>
      )}
      {entry.summary && <p>{entry.summary}</p>}
      {entry.error && <p role="alert" className="text-rose-300">{entry.error}</p>}
      {entry.planningRetry && <button type="button" className="text-sky-200 underline"
        onClick={() => onPlanningRetry(entry.planningRetry)}>Thử lại lập kế hoạch</button>}
      {entry.status !== 'finished' && (
        <button type="button" className="text-zinc-300 underline" onClick={() => onControl({ workflowId: entry.id, decision: 'stop' })}>
          Dừng
        </button>
      )}
    </section>
  );
}
