import {useRef,useState} from 'react';
import {artistTrackApi} from '../../services/artistTrackService.js';
import {currentAuthIdentity} from '../../services/sessionApiClient.js';

export default function UploadTrackForm({albums,onClose,onSuccess}) {
  const [form,setForm]=useState({title:'',genre:'indie',duration:'',albumId:'',type:'self_owned',source:'',permission:'',attributionRequired:'',attribution:'',confirmed:false});
  const [file,setFile]=useState(null),[pending,setPending]=useState(false),[error,setError]=useState('');
  const operation=useRef(null),busy=useRef(false),origin=useRef(currentAuthIdentity());
  const set=(key,value)=>setForm(previous=>({...previous,[key]:value}));
  async function submit(event) {
    event.preventDefault();if(busy.current || origin.current!==currentAuthIdentity())return;
    if(!file || file.size>52428800){setError('Chọn tệp MP3 không quá 50 MiB.');return;}
    if(!form.confirmed || !/^\d{1,2}:[0-5]\d$/.test(form.duration)){setError('Kiểm tra thời lượng và xác nhận quyền sử dụng.');return;}
    busy.current=true;setPending(true);setError('');operation.current ||= crypto.randomUUID();
    try {
      await artistTrackApi.upload({operationId:operation.current,file,metadata:{title:form.title,genre:form.genre,duration:form.duration,albumId:form.albumId || null,rights:{confirmed:form.confirmed,type:form.type,source:form.source || null,permission:form.permission || null,attributionRequired:form.attributionRequired==='yes',attribution:form.attributionRequired==='yes'?form.attribution:null}}});
      if(origin.current===currentAuthIdentity())await onSuccess();
    } catch {if(origin.current===currentAuthIdentity())setError('Không thể xác nhận tải lên. Hãy thử lại cùng thông tin hoặc đóng biểu mẫu.');}
    finally {busy.current=false;setPending(false);}
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"><form onSubmit={submit} className="my-auto w-full max-w-md space-y-3 rounded-xl bg-zinc-900 p-6"><h2 className="text-xl font-bold">Tải bài hát MP3</h2>
    <label className="block">Tệp MP3<input required type="file" accept="audio/mpeg,.mp3" disabled={pending} onChange={e=>setFile(e.target.files?.[0] || null)} /></label>
    <label className="block">Tên bài hát<input required className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.title} onChange={e=>set('title',e.target.value)} /></label>
    <label className="block">Thời lượng (m:ss)<input required className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.duration} onChange={e=>set('duration',e.target.value)} /></label>
    <label className="block">Thể loại<select className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.genre} onChange={e=>set('genre',e.target.value)}>{['vpop','indie','rnb','lofi','ballad','chill'].map(g=><option key={g}>{g}</option>)}</select></label>
    <label className="block">Album<select className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.albumId} onChange={e=>set('albumId',e.target.value)}><option value="">Không có album</option>{albums.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
    <label className="block">Cơ sở quyền<select className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.type} onChange={e=>set('type',e.target.value)}><option value="self_owned">Tự sở hữu</option><option value="licensed">Được cấp phép</option><option value="open">Giấy phép mở</option></select></label>
    {form.type!=='self_owned' && <><label className="block">Nguồn<input required className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.source} onChange={e=>set('source',e.target.value)} /></label><label className="block">Cơ sở cho phép<input required className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.permission} onChange={e=>set('permission',e.target.value)} /></label></>}
    <label className="block">Yêu cầu ghi công<select required className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.attributionRequired} onChange={e=>set('attributionRequired',e.target.value)}><option value="">Chọn một phương án</option><option value="yes">Có</option><option value="no">Không</option></select></label>
    {form.attributionRequired==='yes' && <label className="block">Ghi công<input required className="block w-full rounded bg-zinc-800 p-2" disabled={pending} value={form.attribution} onChange={e=>set('attribution',e.target.value)} /></label>}
    <label className="block"><input required type="checkbox" disabled={pending} checked={form.confirmed} onChange={e=>set('confirmed',e.target.checked)} /> Tôi xác nhận có quyền sử dụng nội dung này.</label>
    {error && <p role="alert">{error}</p>}<button disabled={pending} className="mr-4 text-violet-300" type="submit">{pending?'Đang tải lên…':'Tải lên'}</button><button disabled={pending} type="button" onClick={onClose}>Hủy</button>
  </form></div>;
}
