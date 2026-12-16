import {adminUserApi,DEFAULT_BAN_REASON} from './adminUserApi.js';
import {currentAuthIdentity} from './sessionApiClient.js';

// Separate request lifecycle from presentation so session/race behavior is testable.
export function createAdminUsersController({api=adminUserApi,getIdentity=currentAuthIdentity}={}) {
  let state={status:'idle',users:[],query:{q:'',role:'',status:'',page:1},hasMore:false,dialog:null,pending:false,message:'',error:''};
  let sequence=0,abort,disposed=false;
  const origin=getIdentity();const listeners=new Set();
  const active=()=>!disposed&&getIdentity()===origin;
  function publish(patch) {if(!disposed){state={...state,...patch};listeners.forEach(fn=>fn());}}
  function denied() {publish({status:'denied',users:[],dialog:null,pending:false,message:'',error:'Phiên hoặc quyền quản trị đã thay đổi. Vui lòng đăng nhập lại.'});}
  async function load(query=state.query) {
    if(!active())return denied();
    const request=++sequence;abort?.abort();abort=new AbortController();
    publish({query,status:'loading',users:[],hasMore:false,error:'',dialog:null});
    try {
      const result=await api.list(query,abort.signal);
      if(!active())return denied();if(request!==sequence)return;
      publish({status:'ready',users:result.users,hasMore:result.hasMore});
    } catch(error) {
      if(!active())return denied();if(request!==sequence||error.name==='AbortError')return;
      if(error.denied)return denied();
      publish({status:'error',users:[],error:'Không tải được danh sách người dùng. Hãy thử lại.'});
    }
  }
  return {
    subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},getSnapshot:()=>state,load,
    activate(){disposed=false;},
    filters(patch){if(!state.pending)return load({...state.query,...patch,page:1});},
    page(page){if(!state.pending)return load({...state.query,page});},
    open(user){if(active()&&!state.pending&&state.status==='ready'&&user.role!=='admin')publish({dialog:{user,reason:DEFAULT_BAN_REASON},error:'',message:''});},
    reason(reason){if(state.dialog&&!state.pending)publish({dialog:{...state.dialog,reason}});},
    cancel(){if(!state.pending)publish({dialog:null});},
    async submit() {
      if(!active())return denied();
      const dialog=state.dialog;if(!dialog||state.pending)return;
      const banned=!dialog.user.is_banned;
      if(banned&&(!dialog.reason.trim()||dialog.reason.trim().length>1000))return publish({error:'Nhập lý do khóa từ 1 đến 1000 ký tự.'});
      publish({pending:true,error:'',message:''});
      try {
        const result=await api.setBan(dialog.user.user_id,banned,dialog.reason.trim());
        if(!active())return denied();
        publish({dialog:null,pending:false,message:result.changed?(banned?'Đã khóa người dùng.':'Đã mở khóa người dùng.'):'Trạng thái đã được xác nhận; không có thay đổi.'});
        await load();
      } catch(error) {
        if(!active()||error.denied||error.name==='AbortError')return denied();
        if(error.uncertain)publish({pending:false,dialog:null,status:'error',users:[],message:'',error:'Chưa xác định được kết quả thao tác. Không gửi lại tự động. Tải lại danh sách để kiểm tra trạng thái trước khi thao tác tiếp.'});
        else publish({pending:false,error:'Thao tác thất bại. Không có xác nhận thay đổi; hãy kiểm tra và thử lại.'});
      }
    },
    dispose(){disposed=true;sequence++;abort?.abort();listeners.clear();},
  };
}
