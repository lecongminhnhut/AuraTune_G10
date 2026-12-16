import {adminSongApi,DEFAULT_MODERATION_REASON} from './adminSongApi.js';
import {currentAuthIdentity} from './sessionApiClient.js';
export function createAdminSongsController({api=adminSongApi,getIdentity=currentAuthIdentity}={}) {
  let state={status:'idle',songs:[],query:{q:'',restricted:'',page:1},hasMore:false,dialog:null,pending:false,error:'',message:''};
  const origin=getIdentity(),listeners=new Set();let disposed=false,sequence=0,abort;
  const active=()=>!disposed&&getIdentity()===origin;
  const publish=patch=>{if(!disposed){state={...state,...patch};listeners.forEach(fn=>fn());}};
  const denied=()=>publish({status:'denied',songs:[],query:{q:'',restricted:'',page:1},dialog:null,pending:false,message:'',error:'Phiên hoặc quyền quản trị đã thay đổi.'});
  async function load(query=state.query) {
    if(!active())return denied();const request=++sequence;abort?.abort();abort=new AbortController();
    publish({status:'loading',query,songs:[],hasMore:false,error:'',dialog:null});
    try{const data=await api.list(query,abort.signal);if(!active())return denied();if(request!==sequence)return;publish({status:'ready',songs:data.songs,hasMore:data.hasMore});}
    catch(error){if(!active())return denied();if(request!==sequence||error.name==='AbortError')return;if(error.denied)return denied();publish({status:'error',songs:[],error:'Không tải được danh sách kiểm duyệt.'});}
  }
  async function mutate(song,action,reason) {
    if(!active())return denied();if(state.pending||state.status!=='ready')return;
    if(action==='restrict'&&(!reason?.trim()||reason.trim().length>1000))return publish({error:'Nhập lý do từ 1 đến 1000 ký tự.'});
    publish({pending:true,error:'',message:''});
    try{const result=await api.moderate(song.id,action,reason?.trim());if(!active())return denied();publish({pending:false,dialog:null,message:result.changed?(action==='restrict'?'Đã hạn chế bài hát.':'Đã gỡ hạn chế Admin. Trạng thái của nghệ sĩ được giữ nguyên.'):'Trạng thái đã được xác nhận; không có thay đổi.'});await load();}
    catch(error){if(!active()||error.denied||error.name==='AbortError')return denied();if(error.uncertain)publish({status:'error',songs:[],pending:false,dialog:null,message:'',error:'Chưa xác định kết quả. Không gửi lại tự động; tải lại danh sách trước khi thao tác tiếp.'});else publish({pending:false,error:'Thao tác thất bại. Hãy kiểm tra và thử lại.'});}
  }
  return {
    load,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},getSnapshot:()=>state,activate(){disposed=false;},dispose(){disposed=true;sequence++;abort?.abort();listeners.clear();},
    filters(patch){if(!state.pending)return load({...state.query,...patch,page:1});},page(page){if(!state.pending)return load({...state.query,page});},
    open(song){if(active()&&!state.pending&&state.status==='ready')publish({dialog:{song,reason:DEFAULT_MODERATION_REASON},error:'',message:''});},
    reason(reason){if(state.dialog&&!state.pending)publish({dialog:{...state.dialog,reason}});},cancel(){if(!state.pending)publish({dialog:null});},
    submit(){if(state.dialog)return mutate(state.dialog.song,'restrict',state.dialog.reason);},restore(song){return mutate(song,'restore');},
  };
}
