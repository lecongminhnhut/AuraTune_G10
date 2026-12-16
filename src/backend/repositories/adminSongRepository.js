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
    moderate:(actor,id,action,reason=null)=>rpc('admin_song_moderate',actor,{p_song_id:id,p_action:action,p_reason:reason}),
  };
}
