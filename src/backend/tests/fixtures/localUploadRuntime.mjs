import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {createStudioUploadService} from '../../services/studioUploadService.js';
import {StudioError} from '../../repositories/artistTrackRepository.js';

const sqlErrors = { P0401: [401, 'UNAUTHORIZED'], P0403: [403, 'USER_BANNED'], P0405: [403, 'FORBIDDEN'], P0404: [404, 'NOT_FOUND'], '22023': [400, 'VALIDATION_ERROR'] };

// Explicitly limited to the disposable integration container; never uses Supabase.
export function createLocalUploadRuntime(container) {
  if(process.env.NODE_ENV==='production' || !/^auratune-093-foundation-[a-z0-9-]+$/.test(container || ''))throw Error('Disposable fixture configuration required');
  function query(sql) {return new Promise((resolve,reject)=>{
    const p=spawn('docker',['exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','postgres','-d','fixture'],{stdio:['pipe','pipe','pipe']});let out='',err='';
    p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>err+=x);p.on('error',reject);p.on('close',code=>{if(!code)return resolve(out.trim());const state=err.match(/ERROR:\s+([A-Z0-9]{5}):/)?.[1];reject(new StudioError(...(sqlErrors[state] ?? [500, 'INTERNAL_ERROR'])));});p.stdin.end(sql);
  });}
  function invoke(name,input) {const encoded=Buffer.from(JSON.stringify(input)).toString('base64');return query(`SELECT public.${name}(convert_from(decode('${encoded}','base64'),'UTF8')::jsonb);`);}
  const params=({actor,...rest})=>({...rest,userId:actor.userId,sessionId:actor.sessionId,device:actor.device});
  let simulateLostCommit=process.env.STUDIO_LOCAL_SIMULATE_LOST_COMMIT_ONCE==='true';
  const repository={
    async reserve(input){return JSON.parse(await invoke('local_upload_reserve',{...params(input),worker:randomUUID()}));},
    async finalize(input){const result=await invoke('local_upload_finalize',params(input));if(simulateLostCommit){simulateLostCommit=false;throw Error('Simulated lost commit response');}return result;},
    async lookup(input){return JSON.parse(await invoke('local_upload_lookup',params(input)));}
  };
  const objects=new Map();
  const provider={async upload({objectId,audio}){if(objects.has(objectId) && !objects.get(objectId).equals(audio))throw Error('Object conflict');objects.set(objectId,Buffer.from(audio));}};
  const managedMedia={async open(songId){
    if(!/^[1-9][0-9]{0,18}$/.test(songId))throw Error('Invalid song');
    const objectId=await query(`SELECT provider_object_id FROM public.artist_upload_operation_candidate WHERE state='committed' AND song_id=${songId}::bigint;`);
    const data=objects.get(objectId);if(!data)throw Error('Media unavailable');
    return {type:'managed',size:data.length,contentType:'audio/mpeg',createReadStream:({start,end})=>Readable.from([data.subarray(start,end+1)])};
  }};
  async function lookup(songId){
    if(!/^[1-9][0-9]{0,18}$/.test(songId))return null;
    const result=await query(`SELECT json_build_object('song_id',s.song_id::text,'managed',true,'lyrics',to_jsonb(s)->>'lyrics','is_active',(s.artist_preference='active' AND NOT s.admin_restricted AND s.deleted_at IS NULL AND EXISTS(SELECT 1 FROM public.artist_profile_public a WHERE a.id=s.management_artist_id::text))) FROM public.songs s WHERE s.song_id=${songId}::bigint AND s.management_artist_id IS NOT NULL;`);
    return result?JSON.parse(result):null;
  }
  return {uploadService:createStudioUploadService({repository,provider}),managedMedia,lookup};
}
