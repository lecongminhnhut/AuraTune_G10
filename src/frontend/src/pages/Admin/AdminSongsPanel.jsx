import {useEffect,useState,useSyncExternalStore} from 'react';
import {createAdminSongsController} from '../../services/adminSongsController.js';
const input='rounded-lg border border-white/20 bg-zinc-900 p-2 text-sm';
const button='rounded-lg border border-white/20 px-3 py-2 text-sm disabled:opacity-40';
export function AdminSongsView({state,controller}) {
  return <section aria-label="Kiểm duyệt nội dung" className="mt-6 space-y-4">
    <h2 className="text-lg font-semibold">Kiểm duyệt nội dung</h2>
    {state.status!=='denied'&&<div className="flex flex-wrap gap-3">
      <label>Tìm bài hát<input aria-label="Tìm bài hát" className={input} type="search" value={state.query.q} maxLength={200} disabled={state.pending} onChange={e=>controller.filters({q:e.target.value})} placeholder="Tên bài hát hoặc nghệ sĩ"/></label>
      <label>Hạn chế Admin<select className={input} value={state.query.restricted} disabled={state.pending} onChange={e=>controller.filters({restricted:e.target.value})}><option value="">Tất cả</option><option value="true">Bị hạn chế</option><option value="false">Không hạn chế</option></select></label>
      <button className={button} disabled={state.pending||state.status==='loading'} onClick={()=>controller.load()}>Tải lại</button>
    </div>}
    {state.message&&<p role="status">{state.message}</p>}{state.error&&<p role="alert" className="text-amber-200">{state.error}</p>}
    {state.status==='loading'&&<p role="status">Đang tải bài hát…</p>}
    {state.status==='error'&&<button className={button} onClick={()=>controller.load()}>Thử lại</button>}
    {state.status==='ready'&&<>
      {!state.songs.length?<p>Không tìm thấy bài hát.</p>:<ul className="divide-y divide-white/10">{state.songs.map(song=><li key={song.id} className="space-y-2 py-4">
        <h3 className="font-semibold">{song.title}</h3><p className="text-sm text-zinc-400">{song.artistName||'Chưa có nghệ sĩ'} · ID {song.id}{song.managementArtistId?` · Nghệ sĩ quản lý ${song.managementArtistId}`:' · Catalog gốc, chưa gán quyền quản lý'}</p>
        <p>{song.adminRestricted?'Bị hạn chế bởi Admin':song.managementArtistId&&song.artistPreference==='hidden'?'Nghệ sĩ đang ẩn':song.managementArtistId&&song.artistVisibility!=='public'?'Hồ sơ nghệ sĩ chưa công khai':'Không hạn chế Admin'}</p>
        {song.moderationReason&&<p>Lý do: {song.moderationReason}</p>}
        <p className="text-xs text-zinc-400">{song.uploadedAt?`Thời gian nguồn: ${new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(song.uploadedAt))}`:'Chưa có thời gian tải lên trong nguồn'}</p>
        <details><summary>Thông tin quyền phân phối</summary>{song.rights?<div className="space-y-1 text-sm"><p>Khai báo tải lên — chưa xác minh quyền độc lập.</p>{[['Loại','type'],['Nguồn','source'],['Giấy phép / cho phép','permission'],['Ghi công','attribution']].map(([label,key])=>typeof song.rights[key]==='string'&&<p key={key}>{label}: {song.rights[key]}</p>)}<p>Yêu cầu ghi công: {song.rights.attributionRequired===true?'Có':song.rights.attributionRequired===false?'Không':'Chưa rõ'}</p></div>:<p>Chưa có khai báo quyền trong dữ liệu nguồn.</p>}</details>
        <button className={button} disabled={state.pending} onClick={()=>song.adminRestricted?controller.restore(song):controller.open(song)}>{song.adminRestricted?'Gỡ hạn chế':'Hạn chế'}</button>
      </li>)}</ul>}
      <div className="flex items-center gap-3"><button className={button} disabled={state.pending||state.query.page===1} onClick={()=>controller.page(state.query.page-1)}>Trang trước</button><span>Trang {state.query.page}</span><button className={button} disabled={state.pending||!state.hasMore} onClick={()=>controller.page(state.query.page+1)}>Trang sau</button></div>
      <p className="text-xs text-zinc-400">Xóa vĩnh viễn đang chờ duyệt. Gỡ hạn chế không thay đổi lựa chọn ẩn của nghệ sĩ.</p>
    </>}
    {state.dialog&&<div role="dialog" aria-modal="true" aria-labelledby="moderation-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onKeyDown={e=>{
      if(e.key==='Escape')controller.cancel();if(e.key==='Tab'){const nodes=[...e.currentTarget.querySelectorAll('button:not(:disabled),textarea:not(:disabled)')];if(!nodes.length){e.preventDefault();return;}if(e.shiftKey&&e.target===nodes[0]){e.preventDefault();nodes.at(-1).focus();}else if(!e.shiftKey&&e.target===nodes.at(-1)){e.preventDefault();nodes[0].focus();}}
    }}><form className="w-full max-w-md space-y-4 rounded-xl bg-zinc-900 p-6" onSubmit={e=>{e.preventDefault();controller.submit();}}>
      <h3 id="moderation-title">Hạn chế {state.dialog.song.title}?</h3><label htmlFor="moderation-reason">Lý do hạn chế</label><textarea id="moderation-reason" autoFocus className={`${input} w-full`} required maxLength={1000} disabled={state.pending} value={state.dialog.reason} onChange={e=>controller.reason(e.target.value)}/>
      {state.error&&<p role="alert">{state.error}</p>}<div className="flex gap-3"><button className={button} type="button" disabled={state.pending} onClick={()=>controller.cancel()}>Hủy</button><button className={button} type="submit" disabled={state.pending}>{state.pending?'Đang lưu…':'Xác nhận hạn chế'}</button></div>
    </form></div>}
  </section>;
}
export default function AdminSongsPanel() {
  const [controller]=useState(()=>createAdminSongsController());const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);
  useEffect(()=>{controller.activate();controller.load();return()=>controller.dispose();},[controller]);
  return <AdminSongsView state={state} controller={controller}/>;
}
