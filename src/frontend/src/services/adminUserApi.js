import {apiFetch} from './sessionApiClient.js';
export const DEFAULT_BAN_REASON='Vi phạm tiêu chuẩn cộng đồng';
export class AdminUserApiError extends Error {
  constructor(code,{uncertain=false}={}) {
    super(code);this.code=code;this.uncertain=uncertain;
    this.denied=['UNAUTHORIZED','TOKEN_EXPIRED','FORBIDDEN','USER_BANNED'].includes(code);
  }
}
function userProjection(row) {
  if(typeof row?.user_id!=='string'||typeof row.display_name!=='string'||typeof row.email!=='string'||
    !['user','artist','admin'].includes(row.role)||typeof row.is_banned!=='boolean'||!Number.isFinite(Date.parse(row.created_at))||
    !(row.ban_reason==null||typeof row.ban_reason==='string'))throw new AdminUserApiError('INVALID_RESPONSE');
  const {user_id,display_name,email,role,created_at,is_banned,ban_reason}=row;
  return {user_id,display_name,email,role,created_at,is_banned,ban_reason:ban_reason??null};
}
export function createAdminUserApi({request=apiFetch}={}) {
  async function call(path,options,mutation=false) {
    let response;
    try {response=await request(path,{cache:'no-store',...options});}
    catch(error) {
      if(error.name==='AbortError')throw error;
      throw new AdminUserApiError('UNAVAILABLE',{uncertain:mutation});
    }
    let body;
    try {body=await response.json();}catch {throw new AdminUserApiError('INVALID_RESPONSE',{uncertain:mutation});}
    if(!response.ok||body.success!==true)throw new AdminUserApiError(body.error?.code||'UNAVAILABLE',{uncertain:mutation&&response.status>=500});
    return body.data;
  }
  return {
    async list({q='',role='',status='',page=1}={},signal) {
      const query=new URLSearchParams({page:String(page)});
      if(q.trim())query.set('q',q.trim());if(role)query.set('role',role);if(status)query.set('is_banned',status);
      const data=await call('/admin/users?'+query,{signal});
      if(!Array.isArray(data?.users)||data.users.length>20||data.page!==page||data.page_size!==20||typeof data.has_more!=='boolean')throw new AdminUserApiError('INVALID_RESPONSE');
      return {users:data.users.map(userProjection),page:data.page,hasMore:data.has_more,changeRole:false};
    },
    async setBan(id,banned,reason=DEFAULT_BAN_REASON) {
      const data=await call('/admin/users/'+encodeURIComponent(id)+(banned?'/ban':'/unban'),{
        method:'PUT',body:JSON.stringify(banned?{reason}:{}),retryUnauthorized:false,
      },true);
      try {
        if(typeof data?.changed!=='boolean')throw Error('Invalid result');
        const user=userProjection(data.user);
        if(user.user_id!==id||user.is_banned!==banned)throw Error('Invalid result');
        return {changed:data.changed,user};
      } catch {throw new AdminUserApiError('INVALID_RESPONSE',{uncertain:true});}
    },
  };
}
export const adminUserApi=createAdminUserApi();
