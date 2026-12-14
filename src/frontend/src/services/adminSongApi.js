import {apiFetch} from './sessionApiClient.js';
import {AdminUserApiError} from './adminUserApi.js';
export const DEFAULT_MODERATION_REASON='Vi phạm bản quyền';
function projection(row) {
  if(typeof row?.id!=='string'||!/^\d+$/.test(row.id)||typeof row.title!=='string'||typeof row.adminRestricted!=='boolean'||!['active','hidden'].includes(row.artistPreference))throw new AdminUserApiError('INVALID_RESPONSE');
  if(row.uploadedAt!==null&&!Number.isFinite(Date.parse(row.uploadedAt)))throw new AdminUserApiError('INVALID_RESPONSE');
  if(row.rights!==null&&(typeof row.rights!=='object'||Array.isArray(row.rights)||['type','source','permission','attribution'].some(key=>row.rights[key]!=null&&typeof row.rights[key]!=='string')))throw new AdminUserApiError('INVALID_RESPONSE');
  const {id,title,artistId,artistName,managementArtistId,artistVisibility,artistPreference,adminRestricted,moderationReason,uploadedAt,rights}=row;
  return {id,title,artistId,artistName,managementArtistId,artistVisibility,artistPreference,adminRestricted,
    moderationReason:typeof moderationReason==='string'?moderationReason:null,uploadedAt,
    rights:rights===null?null:{type:rights?.type,source:rights?.source,permission:rights?.permission,attributionRequired:rights?.attributionRequired,attribution:rights?.attribution}};
}
export function createAdminSongApi({request=apiFetch}={}) {
  async function call(path,options,mutation=false) {
    let response,body;
    try{response=await request(path,{cache:'no-store',...options});}
    catch(error){if(error.name==='AbortError')throw error;throw new AdminUserApiError('UNAVAILABLE',{uncertain:mutation});}
    try{body=await response.json();}catch{throw new AdminUserApiError('INVALID_RESPONSE',{uncertain:mutation});}
    if(!response.ok||body.success!==true)throw new AdminUserApiError(body.error?.code||'UNAVAILABLE',{uncertain:mutation&&response.status>=500});
    return body.data;
  }
  return {
    async list({q='',restricted='',page=1}={},signal) {
      const params=new URLSearchParams({page:String(page)});if(q.trim())params.set('q',q.trim());if(restricted)params.set('restricted',restricted);
      const data=await call('/admin/songs?'+params,{signal});
      if(!Array.isArray(data?.songs)||data.songs.length>20||data.page!==page||data.page_size!==20||typeof data.has_more!=='boolean')throw new AdminUserApiError('INVALID_RESPONSE');
      return {songs:data.songs.map(projection),hasMore:data.has_more};
    },
    async moderate(id,action,reason) {
      const data=await call('/admin/songs/'+encodeURIComponent(id),{method:'PUT',retryUnauthorized:false,body:JSON.stringify(action==='restrict'?{action,reason}:{action})},true);
      if(data?.id!==id||typeof data.changed!=='boolean'||data.adminRestricted!==(action==='restrict'))throw new AdminUserApiError('INVALID_RESPONSE',{uncertain:true});
      return data;
    },
  };
}
export const adminSongApi=createAdminSongApi();
