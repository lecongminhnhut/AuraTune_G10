import {AdminUserError} from './adminUserRepository.js';
const codes={P0401:[401,'UNAUTHORIZED'],P0403:[403,'USER_BANNED'],P0405:[403,'FORBIDDEN'],P0404:[404,'NOT_FOUND'],'22023':[400,'VALIDATION_ERROR']};
export function createAdminSongRepository({getClient=async()=>(await import('../../database/supabaseClient.js')).supabase}={}) {
  async function rpc(name,actor,args) {
    try {
      const client=await getClient();if(!client)throw Error('Unavailable');
      const {data,error}=await client.rpc(name,{p_user_id:actor.userId,p_session_id:actor.sessionId,p_device:actor.device,...args});
      if(error)throw new AdminUserError(...(codes[error.code]||[500,'INTERNAL_ERROR']));
      if(!data)throw Error('Unavailable');return data;
    }catch(error){if(error instanceof AdminUserError)throw error;throw new AdminUserError(500,'INTERNAL_ERROR');}
  }
  return {
    list:(actor,{q,restricted,page})=>rpc('admin_song_list',actor,{p_q:q,p_restricted:restricted,p_page:page}),
    async moderate(actor,id,action,reason=null) {
      const data=await rpc('admin_song_moderate',actor,{p_song_id:id,p_action:action,p_reason:reason});
      // The RPC is the current authority. Do not report success for another
      // target, contradictory flags, or a malformed mutation acknowledgement.
      // An existing legacy restriction can have no reason; a new one cannot.
      if(!['restrict','restore'].includes(action)||data.id!==id||typeof data.changed!=='boolean'||
        data.adminRestricted!==(action==='restrict')||!['active','hidden'].includes(data.artistPreference)||
        (action==='restore'?data.moderationReason!==null:
          !(typeof data.moderationReason==='string'&&data.moderationReason.trim()||
            !data.changed&&data.moderationReason===null)))
        throw new AdminUserError(500,'INTERNAL_ERROR');
      return data;
    },
  };
}
