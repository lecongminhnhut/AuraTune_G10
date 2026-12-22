import {useEffect,useState} from 'react';
import {BarChart3,ExternalLink,Headphones,Music2,PencilLine,Upload,Users} from 'lucide-react';
import {useStore} from '../../context/AppStore.jsx';
import {currentAuthIdentity} from '../../services/sessionApiClient.js';
import {artistDashboardApi,DASHBOARD_WINDOWS} from '../../services/artistDashboardService.js';
import {EmptyState,ErrorState,Forbidden,LoginRequired,SectionHeading} from '../../components/common/ui.jsx';
import TrackCover from '../../components/song/TrackCover.jsx';
import {Link} from '../../utils/navigation.jsx';
import {ArtistImage,formatCount,formatDuration} from '../Artist/ArtistPage.jsx';

const dayLabel=date=>{const [,month,dayOfMonth]=date.split('-');return `${Number(dayOfMonth)}/${Number(month)}`;};
const metric=value=>value===null?'—':formatCount(value);
const statusLabel={public:'Công khai',hidden:'Đang ẩn',restricted:'Bị hạn chế'};
const statusClass={public:'bg-emerald-400/10 text-emerald-200',hidden:'bg-white/[0.08] text-zinc-300',restricted:'bg-amber-300/10 text-amber-200'};

function StatTile({icon:IconComponent,label,value,hint}) {
  return <article className="rounded-2xl border border-white/[0.06] bg-white/[0.035] p-4 sm:p-5">
    <p className="flex items-center gap-2 text-xs font-semibold text-zinc-400"><IconComponent size={15} aria-hidden="true" />{label}</p>
    <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-white sm:text-3xl">{value}</p>
    {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
  </article>;
}

// One series, one hue: bars rise from a shared baseline; hover/focus shows the exact day value.
export function DailyPlaysChart({daily}) {
  const [hover,setHover]=useState(null);
  const max=Math.max(1,...daily.map(entry=>entry.plays));
  const ticks=[max,Math.round(max/2),0].filter((value,index,all)=>all.indexOf(value)===index);
  const labelEvery=daily.length>14?5:1;
  const active=hover===null?null:daily[hover];
  return <figure className="mt-4">
    <div className="relative h-48 sm:h-56" onMouseLeave={()=>setHover(null)}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-6">
        {ticks.map(value=><div key={value} className="flex items-center gap-2 text-[10px] tabular-nums text-zinc-500"><span className="w-8 text-right">{formatCount(value)}</span><span className="h-px flex-1 bg-white/[0.06]" /></div>)}
      </div>
      <div className="absolute inset-0 bottom-6 left-10 flex items-end gap-[2px]">
        {daily.map((entry,index)=><button key={entry.date} type="button" aria-label={`${dayLabel(entry.date)}: ${formatCount(entry.plays)} lượt nghe`}
          onMouseEnter={()=>setHover(index)} onFocus={()=>setHover(index)} onBlur={()=>setHover(null)}
          className="group relative flex h-full min-w-0 flex-1 items-end focus-visible:outline-none">
          <span className={`block w-full rounded-t-[4px] transition-colors ${hover===index?'bg-violet-200':'bg-violet-300/80'} group-focus-visible:ring-2 group-focus-visible:ring-white`} style={{height:entry.plays?`${Math.max(2,entry.plays/max*100)}%`:'2px',opacity:entry.plays?1:0.35}} />
        </button>)}
      </div>
      <div aria-hidden="true" className="absolute bottom-0 left-10 right-0 flex gap-[2px]">
        {daily.map((entry,index)=><span key={entry.date} className="min-w-0 flex-1 text-center text-[10px] tabular-nums text-zinc-500">{index%labelEvery===0 || index===daily.length-1?dayLabel(entry.date):''}</span>)}
      </div>
      {active && <div role="status" className="pointer-events-none absolute right-0 top-0 rounded-lg border border-white/10 bg-[#1c1c22] px-3 py-2 text-xs shadow-xl">
        <p className="text-zinc-400">{dayLabel(active.date)}</p><p className="font-semibold tabular-nums text-white">{formatCount(active.plays)} lượt nghe</p>
      </div>}
    </div>
    <table className="sr-only"><caption>Lượt nghe theo ngày</caption><thead><tr><th scope="col">Ngày</th><th scope="col">Lượt nghe</th></tr></thead>
      <tbody>{daily.map(entry=><tr key={entry.date}><td>{entry.date}</td><td>{entry.plays}</td></tr>)}</tbody></table>
  </figure>;
}

export function SongPerformance({songs,days,historyAvailable}) {
  if(!songs.length)return <div className="mt-4"><EmptyState compact icon={Music2} title="Chưa có bài hát" description="Tải bài hát đầu tiên trong Studio để bắt đầu theo dõi lượt nghe.">
    <Link to="/studio" className="rounded-full bg-violet-300 px-4 py-1.5 text-xs font-bold text-zinc-950">Mở Studio</Link></EmptyState></div>;
  const maxWindow=Math.max(1,...songs.map(song=>song.windowPlays ?? 0));
  return <div className="mt-3 overflow-x-auto">
    <table className="w-full min-w-[36rem] text-left text-sm">
      <thead className="border-b border-white/[0.06] text-xs text-zinc-500"><tr>
        <th scope="col" className="w-8 py-2 font-medium">#</th><th scope="col" className="py-2 font-medium">Bài hát</th>
        <th scope="col" className="py-2 text-right font-medium">Tổng lượt nghe</th>
        <th scope="col" className="w-48 py-2 pl-6 font-medium">{days} ngày qua</th>
      </tr></thead>
      <tbody>{songs.map((song,index)=><tr key={song.id} className="border-b border-white/[0.04] last:border-0">
        <td className="py-2.5 tabular-nums text-zinc-400">{index+1}</td>
        <td className="py-2.5"><div className="flex min-w-0 items-center gap-3">
          <TrackCover track={{id:song.id,title:song.title,coverUrl:song.coverUrl}} className="h-10 w-10 shrink-0 rounded" />
          <div className="min-w-0"><p className="truncate font-semibold text-white">{song.title}</p>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400"><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass[song.status]}`}>{statusLabel[song.status]}</span>{song.durationSeconds!==null && <span className="tabular-nums">{formatDuration(song.durationSeconds)}</span>}</p></div>
        </div></td>
        <td className="py-2.5 text-right tabular-nums text-zinc-200">{metric(song.totalPlays)}</td>
        <td className="py-2.5 pl-6">{historyAvailable && song.windowPlays!==null
          ? <div className="flex items-center gap-2"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]"><span className="block h-full rounded-full bg-violet-300" style={{width:`${song.windowPlays/maxWindow*100}%`}} /></span><span className="w-10 text-right tabular-nums text-zinc-200">{formatCount(song.windowPlays)}</span></div>
          : <span className="text-zinc-500">—</span>}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function QuickLinks({artistId,uploadEnabled}) {
  const links=[
    uploadEnabled && {to:'/studio',icon:Upload,title:'Tải bài hát mới',description:'Mở Studio và chọn “Tải bài hát”.'},
    {to:'/studio',icon:PencilLine,title:'Quản lý & chỉnh sửa bài hát',description:'Sửa tên, thể loại, album, ẩn hoặc khôi phục bài hát.'},
    {to:'/artist/'+encodeURIComponent(artistId),icon:ExternalLink,title:'Xem hồ sơ công khai',description:'Trang người nghe nhìn thấy.'},
  ].filter(Boolean);
  return <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{links.map(({to,icon:IconComponent,title,description})=>
    <Link key={title} to={to} className="group flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.035] p-4 transition hover:border-violet-300/40 hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-300/15 text-violet-200"><IconComponent size={18} aria-hidden="true" /></span>
      <span className="min-w-0"><span className="block text-sm font-semibold text-white group-hover:underline">{title}</span><span className="mt-0.5 block text-xs leading-5 text-zinc-400">{description}</span></span>
    </Link>)}</div>;
}

export function DashboardView({data,days,onDays,uploadEnabled=false}) {
  const {artist,totals,history}=data;
  return <div className="pb-12">
    <section className="relative overflow-hidden px-5 pb-6 pt-6 sm:px-8 sm:pt-8">
      <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-violet-500/15 blur-[100px]" />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full ring-2 ring-white/10 sm:h-20 sm:w-20"><ArtistImage name={artist.name} imageUrl={artist.imageUrl} textClassName="text-xl sm:text-2xl" /></div>
          <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-200/80">Bảng điều khiển nghệ sĩ</p>
            <h1 className="mt-1 truncate text-3xl font-bold tracking-tight text-white sm:text-4xl">{artist.name}</h1></div>
        </div>
        <div role="group" aria-label="Khoảng thời gian" className="flex rounded-full bg-white/[0.06] p-1">
          {DASHBOARD_WINDOWS.map(value=><button key={value} type="button" aria-pressed={days===value} onClick={()=>onDays(value)} className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${days===value?'bg-white text-zinc-950':'text-zinc-300 hover:text-white'}`}>{value} ngày</button>)}
        </div>
      </div>
      {artist.profileVisibility!=='public' && <p role="note" className="relative mt-4 rounded-lg bg-amber-300/10 p-3 text-xs text-amber-100">Hồ sơ của bạn chưa công khai nên người nghe chưa thấy bài hát. Liên hệ Admin để được duyệt.</p>}
    </section>
    <div className="space-y-10 px-5 sm:px-8">
      <section aria-label="Tổng quan" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Headphones} label="Tổng lượt nghe" value={metric(totals.totalPlays)} hint="Từ trước đến nay" />
        <StatTile icon={Users} label="Người theo dõi" value={metric(totals.followers)} />
        <StatTile icon={BarChart3} label={`Lượt nghe ${days} ngày qua`} value={metric(totals.windowPlays)} hint={totals.windowListeners===null?null:`${formatCount(totals.windowListeners)} người nghe còn lưu lịch sử`} />
        <StatTile icon={Music2} label="Bài hát" value={formatCount(totals.tracks)} hint={`${formatCount(totals.publicTracks)} đang công khai`} />
      </section>
      <section aria-label="Lượt nghe theo ngày">
        <SectionHeading title="Lượt nghe theo ngày" subtitle={`${dayLabel(data.window.from)} – ${dayLabel(data.window.to)} (giờ Việt Nam)`} />
        {data.daily ? <DailyPlaysChart daily={data.daily} /> : <div className="mt-4"><EmptyState compact icon={BarChart3} title="Chưa có dữ liệu lượt nghe" description="Lượt nghe theo ngày sẽ hiển thị khi nguồn thống kê lượt nghe khả dụng." /></div>}
        {history.available && !history.complete && <p className="mt-2 text-xs text-zinc-500">Đã đạt giới hạn dữ liệu; số liệu theo ngày có thể thấp hơn thực tế.</p>}
        <p className="mt-2 text-xs text-zinc-500">Lượt nghe đã ghi nhận vẫn được giữ khi người nghe xóa lịch sử của họ. Số người nghe chỉ tính những người còn lưu lịch sử nghe trong khoảng này.</p>
      </section>
      <section aria-label="Bài hát nổi bật"><SectionHeading title="Bài hát theo lượt nghe" subtitle="Sắp xếp theo tổng lượt nghe" />
        <SongPerformance songs={data.songs} days={days} historyAvailable={history.available} /></section>
      <section aria-label="Lối tắt"><SectionHeading title="Lối tắt" /><QuickLinks artistId={artist.id} uploadEnabled={uploadEnabled} /></section>
    </div>
  </div>;
}

export default function ArtistDashboardPage() {
  const store=useStore();
  const origin=store.currentUser && !store.sessionRestoring?currentAuthIdentity():null;
  const [days,setDays]=useState(30);
  const [attempt,setAttempt]=useState(0);
  const [state,setState]=useState({status:'loading',data:null,error:null});
  useEffect(()=>{
    if(!origin)return undefined;
    const controller=new AbortController();
    setState(previous=>({status:'loading',data:previous.data?.window.days===days?previous.data:null,error:null}));
    artistDashboardApi.read(days,{signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted && currentAuthIdentity()===origin)setState({status:'ready',data,error:null});})
      .catch(error=>{if(!controller.signal.aborted && error.name!=='AbortError' && currentAuthIdentity()===origin)setState({status:'error',data:null,error:error.kind ?? 'unavailable'});});
    return ()=>controller.abort();
  },[origin,days,attempt]);
  if(store.sessionRestoring)return <p role="status" className="p-8 text-zinc-400">Đang kiểm tra phiên đăng nhập…</p>;
  if(!store.currentUser || !origin || state.error==='auth')return <LoginRequired description="Đăng nhập bằng tài khoản nghệ sĩ để xem bảng điều khiển." />;
  if(state.error==='denied')return <Forbidden description="Bảng điều khiển chỉ dành cho tài khoản nghệ sĩ đã liên kết và đang hoạt động. Liên hệ Admin để kiểm tra liên kết." />;
  if(state.status==='error')return <div className="px-5 py-10 sm:px-8"><ErrorState title="Không tải được bảng điều khiển" onRetry={()=>setAttempt(value=>value+1)} /></div>;
  if(!state.data)return <div className="animate-pulse space-y-6 px-5 py-8 sm:px-8" role="status" aria-label="Đang tải bảng điều khiển"><div className="h-20 w-72 rounded-xl bg-white/[0.05]" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0,1,2,3].map(index=><div key={index} className="h-28 rounded-2xl bg-white/[0.05]" />)}</div><div className="h-56 rounded-2xl bg-white/[0.04]" /></div>;
  return <DashboardView data={state.data} days={days} onDays={setDays} uploadEnabled={import.meta.env?.VITE_STUDIO_UPLOAD_ENABLED==='true'} />;
}
