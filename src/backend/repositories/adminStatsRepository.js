import {AdminUserError} from './adminUserRepository.js';
export function createAdminStatsRepository({getClient=async()=>(await import('../../database/supabaseClient.js')).supabase}={}) {
  return {async read(actor) {
    try {
      const client=await getClient();
      const {data,error}=await client.rpc('admin_platform_stats',{p_user_id:actor.userId,p_session_id:actor.sessionId,p_device:actor.device});
      if(error){const mapping={P0401:[401,'UNAUTHORIZED'],P0403:[403,'USER_BANNED'],P0405:[403,'FORBIDDEN']};throw new AdminUserError(...(mapping[error.code]||[500,'INTERNAL_ERROR']));}
      if(!data?.metrics||!Object.values(data.metrics).some(m=>m.status==='available'))throw new Error('Unavailable');
      return data;
    }catch(error){if(error instanceof AdminUserError)throw error;throw new AdminUserError(500,'INTERNAL_ERROR');}
  }};
}
