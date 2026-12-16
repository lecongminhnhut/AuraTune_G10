import {useEffect,useMemo,useSyncExternalStore} from 'react';
import {createAdminStatsController} from '../../services/adminStatsController.js';
const labels={users:'Tổng người dùng',artists:'Nghệ sĩ công khai',tracks:'Tổng bài hát',plays:'Lượt nghe được lưu giữ'};
export default function AdminStatsPanel({controller:provided}) {
  const controller=useMemo(()=>provided||createAdminStatsController(),[provided]);
  const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot);
  useEffect(()=>{controller.activate();controller.load();return()=>controller.dispose();},[controller]);
  return <section className="mt-6 space-y-4" aria-label="Thống kê nền tảng">
    <button className="rounded-lg border border-white/20 px-4 py-2" disabled={state.status==='loading'} onClick={()=>controller.load()}>Làm mới thống kê</button>
    {state.status==='loading'&&<p role="status">Đang tính thống kê…</p>}
    {state.status==='denied'&&<p role="alert">Phiên hoặc quyền quản trị đã thay đổi.</p>}
    {state.status==='error'&&<p role="alert">Không tải được thống kê. Hãy thử làm mới.</p>}
    {state.status==='ready'&&<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Object.entries(labels).map(([key,label])=>{
      const metric=state.metrics[key];return <article key={key} className="rounded-2xl border border-white/10 p-5"><h3>{label}</h3>
        <p className="my-2 text-2xl font-bold">{metric.status==='available'?new Intl.NumberFormat('vi-VN').format(BigInt(metric.value)):'Chưa khả dụng'}</p>
        {metric.calculatedAt&&<time dateTime={metric.calculatedAt}>{new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(metric.calculatedAt))} (UTC+7)</time>}
        <p className="mt-2 text-xs text-zinc-400">{key==='tracks'?'Định nghĩa kho bài hát đang chờ duyệt.':key==='plays'?'Sự kiện còn lưu trong lịch sử, không phải lượt nghe trọn đời. Phân loại demo chưa khả dụng.':key==='users'?'Mọi vai trò, bao gồm tài khoản bị cấm. Chỉ số tài khoản khóa đang chờ duyệt.':'Theo chính sách hồ sơ công khai hiện có. Chỉ số vai trò Artist đang chờ duyệt.'}</p>
      </article>;
    })}</div>}
  </section>;
}
