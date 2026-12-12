import {randomUUID} from 'node:crypto';
import {StudioError} from './artistTrackRepository.js';
const errors={P0401:[401,'UNAUTHORIZED'],P0403:[403,'USER_BANNED'],P0405:[403,'FORBIDDEN'],P0404:[404,'NOT_FOUND'],P0409:[409,'CONFLICT'],'22023':[400,'VALIDATION_ERROR']};
export function createArtistUploadRepository({getClient=async()=>(await import('../../database/supabaseClient.js')).supabase}={}) {
  async function call(name,args){
    try {const client=await getClient();if(!client)throw Error('Unavailable');const {data,error}=await client.rpc(name,args);if(error)throw new StudioError(...(errors[error.code] || [500,'INTERNAL_ERROR']));return data;}
    catch(error){if(error instanceof StudioError)throw error;throw new StudioError(500,'INTERNAL_ERROR');}
  }
  const identity=actor=>({p_user_id:actor.userId,p_session_id:actor.sessionId,p_device:actor.device});
  return {
    async reserve({actor,operationId,fingerprint,albumId}) {
      const data=await call('artist_upload_reserve',{...identity(actor),p_operation_id:operationId,p_fingerprint:fingerprint,p_album_id:albumId,p_worker_id:randomUUID()});
      if(!data || !['acquired','busy','committed'].includes(data.status))throw new StudioError(500,'INTERNAL_ERROR');
      if(data.status==='acquired' && (typeof data.objectId!=='string' || (!data.token || typeof data.token.worker!=='string' || typeof data.token.fence!=='string' || !/^[1-9]\d*$/.test(data.token.fence))))throw new StudioError(500,'INTERNAL_ERROR');
      if(data.status==='committed' && (typeof data.songId!=='string' || !/^[1-9]\d*$/.test(data.songId)))throw new StudioError(500,'INTERNAL_ERROR');
      return data;
    },
    async finalize({actor,operationId,fingerprint,token,declaration}) {
      const songId=await call('artist_upload_finalize',{...identity(actor),p_operation_id:operationId,p_fingerprint:fingerprint,p_worker_id:token?.worker,p_fence:token?.fence,p_declaration:declaration});
      if(typeof songId!=='string' || !/^[1-9]\d*$/.test(songId))throw new StudioError(500,'INTERNAL_ERROR');return songId;
    },
    async lookup({actor,operationId,fingerprint}) {return call('artist_upload_lookup',{...identity(actor),p_operation_id:operationId,p_fingerprint:fingerprint});},
    async resolveObject(songId) {return call('artist_upload_media_object',{p_song_id:songId});}
  };
}
