import {useEffect,useState,useSyncExternalStore} from 'react';
import {createAdminUsersController} from '../../services/adminUsersController.js';
const roles={user:'Người nghe',artist:'Nghệ sĩ',admin:'Quản trị'};
const inputClass='rounded-lg border border-white/20 bg-zinc-900 p-2 text-sm text-white';
const buttonClass='rounded-lg border border-white/20 px-3 py-2 text-sm disabled:opacity-40';

export function AdminUsersView({state,controller}) {
  return <section className="mt-6 space-y-4" aria-label="Quản lý người dùng">
    <h2 className="text-lg font-semibold">Người dùng</h2>
    {state.status!=='denied'&&<div className="flex flex-wrap gap-2">
      <label>Tìm tài khoản <input className={inputClass} type="search" aria-label="Tìm tài khoản" value={state.query.q} disabled={state.pending} onChange={e=>controller.filters({q:e.target.value})} placeholder="Tên hoặc email" maxLength={200}/></label>
      <label>Vai trò <select className={inputClass} value={state.query.role} disabled={state.pending} onChange={e=>controller.filters({role:e.target.value})}><option value="">Tất cả vai trò</option>{Object.entries(roles).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Trạng thái <select className={inputClass} value={state.query.status} disabled={state.pending} onChange={e=>controller.filters({status:e.target.value})}><option value="">Tất cả trạng thái</option><option value="false">Đang hoạt động</option><option value="true">Đã khóa</option></select></label>
      <button className={buttonClass} disabled={state.pending||state.status==='loading'} onClick={()=>controller.load()}>Tải lại</button>
    </div>}
    {state.message&&<p role="status">{state.message}</p>}
    {state.error&&<p role="alert" className="text-amber-200">{state.error}</p>}
    {state.status==='loading'&&<p role="status">Đang tải người dùng…</p>}
    {state.status==='error'&&<button className={buttonClass} onClick={()=>controller.load()}>Thử lại</button>}
    {state.status==='ready'&&<>
      {!state.users.length?<p>Không tìm thấy người dùng.</p>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Tài khoản','Vai trò','Ngày tạo','Trạng thái','Thao tác'].map(label=><th className="p-2" key={label}>{label}</th>)}</tr></thead><tbody>
        {state.users.map(user=><tr className="border-t border-white/10" key={user.user_id}>
          <td className="p-2"><p>{user.display_name}</p><p className="text-zinc-400">{user.email}</p><small>{user.user_id}</small></td>
          <td className="p-2">{roles[user.role]}</td><td className="p-2">{new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(user.created_at))}</td>
          <td className="p-2">{user.is_banned?'Đã khóa':'Đang hoạt động'}{user.ban_reason&&<p className="text-zinc-400">{user.ban_reason}</p>}</td>
          <td className="p-2"><button className={buttonClass} disabled={state.pending||user.role==='admin'} onClick={()=>controller.open(user)}>{user.is_banned?'Mở khóa':'Khóa'}</button></td>
        </tr>)}
      </tbody></table></div>}
      <div className="flex items-center gap-3"><button className={buttonClass} disabled={state.pending||state.query.page===1} onClick={()=>controller.page(state.query.page-1)}>Trang trước</button><span>Trang {state.query.page}</span><button className={buttonClass} disabled={state.pending||!state.hasMore} onClick={()=>controller.page(state.query.page+1)}>Trang sau</button></div>
      <p className="text-xs text-zinc-400">Đổi vai trò và mở khóa tài khoản quản trị đang chờ duyệt chính sách.</p>
    </>}
    {state.dialog&&<div role="dialog" aria-modal="true" aria-labelledby="admin-user-confirm" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onKeyDown={e=>{
      if(e.key==='Escape')controller.cancel();
      if(e.key==='Tab') {
        const controls=[...e.currentTarget.querySelectorAll('button:not(:disabled),textarea:not(:disabled)')];
        if(!controls.length){e.preventDefault();return;}
        const first=controls[0],last=controls.at(-1);
        if(e.shiftKey&&e.target===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus();}
      }
    }}>
      <form className="w-full max-w-md space-y-4 rounded-xl bg-zinc-900 p-6" onSubmit={e=>{e.preventDefault();controller.submit();}}>
        <h3 id="admin-user-confirm">{state.dialog.user.is_banned?'Xác nhận mở khóa':'Xác nhận khóa'} {state.dialog.user.display_name}</h3>
        <p>{state.dialog.user.email}</p>
        {!state.dialog.user.is_banned&&<div><label htmlFor="admin-ban-reason">Lý do khóa</label><textarea id="admin-ban-reason" autoFocus className={`${inputClass} mt-2 w-full`} required maxLength={1000} value={state.dialog.reason} disabled={state.pending} onChange={e=>controller.reason(e.target.value)}/></div>}
        {state.error&&<p role="alert">{state.error}</p>}
        <div className="flex gap-2"><button autoFocus={state.dialog.user.is_banned} type="button" className={buttonClass} disabled={state.pending} onClick={()=>controller.cancel()}>Hủy</button><button type="submit" className={buttonClass} disabled={state.pending}>{state.pending?'Đang lưu…':'Xác nhận'}</button></div>
      </form>
    </div>}
  </section>;
}
export default function AdminUsersPanel() {
  const [controller]=useState(()=>createAdminUsersController());
  const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);
  useEffect(()=>{controller.activate();controller.load();return()=>controller.dispose();},[controller]);
  return <AdminUsersView state={state} controller={controller}/>;
}
