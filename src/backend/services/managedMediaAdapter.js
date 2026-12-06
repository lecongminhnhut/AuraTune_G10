import {Readable} from 'node:stream';
import {getCloudinary} from '../config/cloudinary.js';

// resolveObject is a trusted server-side lookup returning an internal provider ID.
// It must never return a caller-supplied URL. This adapter is not enabled by default.
export function createManagedMediaAdapter({resolveObject,fetchImpl=fetch,cloudinary=getCloudinary()}={}) {
  if(typeof resolveObject!=='function')throw new TypeError('Internal media lookup required');
  return {async open(songId) {
    const object=await resolveObject(songId);
    if(typeof object!=='string' || !/^[A-Za-z0-9_/-]{1,512}$/.test(object) || object.split('/').some(part=>!part || part==='.' || part==='..'))throw Error('Media unavailable');
    const config=cloudinary.config();
    if(!/^[A-Za-z0-9_-]+$/.test(config.cloud_name || ''))throw Error('Media unavailable');
    const signed=cloudinary.url(object,{resource_type:'video',type:'authenticated',sign_url:true,secure:true});
    const url=new URL(signed);
    if(url.protocol!=='https:' || url.hostname!=='res.cloudinary.com' || url.port || url.username || url.password || !url.pathname.startsWith('/'+config.cloud_name+'/video/authenticated/'))throw Error('Media unavailable');
    const head=await fetchImpl(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(10000)});
    const size=Number(head.headers.get('content-length'));
    if(!head.ok || !Number.isSafeInteger(size) || size<1 || size>52428800)throw Error('Media unavailable');
    return {type:'managed',size,contentType:'audio/mpeg',createReadStream({start,end}) {
      const controller=new AbortController();const output=new Readable({read(){},destroy(error,callback){controller.abort();callback(error);}});
      fetchImpl(url,{headers:{Range:`bytes=${start}-${end}`},redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])}).then(response=>{
        if(response.status!==206 || response.headers.get('content-range')!==`bytes ${start}-${end}/${size}` || !response.body)throw Error('Media unavailable');
        const input=Readable.fromWeb(response.body);input.on('error',error=>output.destroy(error));input.on('data',chunk=>{if(!output.push(chunk))input.pause();});output._read=()=>input.resume();input.on('end',()=>output.push(null));output.on('close',()=>input.destroy());
      }).catch(error=>output.destroy(error));
      return output;
    }};
  }};
}
