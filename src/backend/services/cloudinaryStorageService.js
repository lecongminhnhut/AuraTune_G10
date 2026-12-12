
import { Readable } from 'node:stream';
import { fileTypeFromBuffer } from 'file-type';
import cloudinary from '../config/cloudinary.js';

const formats = {
  audio: ['audio/mpeg'],
  image: ['image/png', 'image/jpeg', 'image/webp']
};

export async function uploadMedia(file, kind) {
  const detected = await fileTypeFromBuffer(file.buffer);

  if (!formats[kind]?.includes(detected?.mime)) {
    const error = new Error('Unsupported file format');
    error.statusCode = 400;
    throw error;
  }

  const options = {
    resource_type: kind === 'audio' ? 'video' : 'image',
    folder: kind === 'audio'
      ? 'auratune/audio'
      : 'auratune/covers',
    format: detected.ext === 'jpg'
      ? 'jpg'
      : detected.ext,
    unique_filename: true,
    overwrite: false
  };

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error) return reject(error);
        resolve({
          public_id: result.public_id,
          secure_url: result.secure_url,
          resource_type: result.resource_type,
          bytes: result.bytes
        });
      }
    );

    Readable.from([file.buffer])
      .on('error', reject)
      .pipe(stream);
  });
}

// Managed Studio media uses authenticated delivery and never returns provider URLs.
// Call only after the database has authorized and reserved this exact object ID.
export function createManagedCloudinaryUploader({getClient=()=>cloudinary}={}) {
  return {upload({objectId,audio,signal}) {
    if(typeof objectId!=='string' || !/^auratune\/managed\/[a-f0-9-]{36}$/i.test(objectId) || !Buffer.isBuffer(audio) || !audio.length || audio.length>52428800)throw new TypeError('Invalid managed media');
    if(signal?.aborted)return Promise.reject(new Error('Upload aborted'));
    return new Promise((resolve,reject)=>{
      let done=false;let stream;
      const finish=(error,value)=>{if(done)return;done=true;signal?.removeEventListener('abort',abort);if(error)reject(error);else resolve(value);};
      const abort=()=>{stream?.destroy();finish(new Error('Upload aborted'));};
      try {
        stream=getClient().uploader.upload_stream({resource_type:'video',type:'authenticated',public_id:objectId,overwrite:false,unique_filename:false},(error,result)=>{
          if(error)return finish(new Error('Managed media upload failed'));
          if(result?.public_id!==objectId || result?.resource_type!=='video' || result?.type!=='authenticated' || result?.bytes!==audio.length)return finish(new Error('Managed media response mismatch'));
          finish(null,{objectId});
        });
        stream.on('error',()=>finish(new Error('Managed media upload failed')));
        signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)return abort();
        Readable.from([audio]).on('error',()=>finish(new Error('Managed media upload failed'))).pipe(stream);
      } catch {finish(new Error('Managed media upload failed'));}
    });
  }};
}
