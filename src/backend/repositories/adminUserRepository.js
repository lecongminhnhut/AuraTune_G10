const errors={P0401:[401,'UNAUTHORIZED'],P0403:[403,'USER_BANNED'],P0404:[404,'NOT_FOUND'],P0405:[403,'FORBIDDEN'],'22023':[400,'VALIDATION_ERROR']};
export class AdminUserError extends Error {
  constructor(status,code) {super(code);this.status=status;this.code=code;}
}
export function createAdminUserRepository({getClient=async()=>(await import('../../database/supabaseClient.js')).supabase}={}) {
  async function rpc(name,actor,args) {
    try {
      const client=await getClient();if(!client)throw Error('Unavailable');
      const {data,error}=await client.rpc(name,{p_user_id:actor.userId,p_session_id:actor.sessionId,p_device:actor.device,...args});
      if(error)throw new AdminUserError(...(errors[error.code]||[500,'INTERNAL_ERROR']));
      if(!data)throw Error('Unavailable');
      return data;
    } catch(error) {if(error instanceof AdminUserError)throw error;throw new AdminUserError(500,'INTERNAL_ERROR');}
  }
  return {
    list:(actor,{q,role,banned,page})=>rpc('admin_user_list',actor,{p_q:q,p_role:role,p_banned:banned,p_page:page}),
    setBan:(actor,target,banned,reason)=>rpc('admin_user_set_ban',actor,{p_target:target,p_banned:banned,p_reason:reason}),
  };
}
