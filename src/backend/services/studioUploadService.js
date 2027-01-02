import {createHash} from 'node:crypto';
import {parseDuration,validateAlbumId,validateGenre,validateRightsDeclaration,validateTitle} from '../utils/artistTrackValidation.js';
import {validateMp3Audio} from '../utils/mp3Validation.js';

function isCanonicalSongId(songId) {
  return typeof songId === 'string' && /^[1-9][0-9]{0,18}$(?![\s\S])/.test(songId)
    && BigInt(songId) <= 9223372036854775807n;
}

function requireCommittedSongId(songId) {
  if (!isCanonicalSongId(songId)) {
    throw Object.assign(new Error('Invalid committed song ID'), {status:500,code:'INTERNAL_ERROR'});
  }
  return songId;
}

// Repository methods must perform authorization and ownership checks in their own transactions.
// This service is disabled unless a caller supplies those methods and a controlled provider.
export function createStudioUploadService({repository,provider,validateAudio=validateMp3Audio}) {
  if(!repository || !provider || typeof provider.upload!=='function')throw new TypeError('Upload dependencies required');
  return {async upload({actor,operationId,metadata,audio,signal}) {
    if(typeof operationId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(operationId))throw new TypeError('Invalid operation');
    if(!metadata || Object.getPrototypeOf(metadata)!==Object.prototype || Object.keys(metadata).some(k=>!['title','genre','duration','albumId','rights'].includes(k)))throw new TypeError('Invalid metadata');
    const declaration={title:validateTitle(metadata.title,{edit:false}),genre:validateGenre(metadata.genre),durationSeconds:parseDuration(metadata.duration),albumId:validateAlbumId(metadata.albumId ?? null),rights:validateRightsDeclaration(metadata.rights)};
    try {await validateAudio(audio,{signal});} catch(error) {
      if(error instanceof TypeError)throw error;
      if(['Unsupported audio format','MP3 audio stream missing','Audio decoding failed','Invalid audio stream inspection'].includes(error.message))throw Object.assign(new Error('Invalid audio'),{status:400,code:'VALIDATION_ERROR'});
      if (error.message === 'Audio tool unavailable') throw Object.assign(new Error('Audio validation unavailable'), { status: 503, code: 'FEATURE_UNAVAILABLE' });
      throw error;
    }
    const digest=createHash('sha256').update(audio).digest('hex');
    const fingerprint=createHash('sha256').update(JSON.stringify({declaration,digest})).digest('hex');
    const reservation=await repository.reserve({actor,operationId,fingerprint,albumId:declaration.albumId});
    if(reservation.status==='committed')return {songId:requireCommittedSongId(reservation.songId),replayed:true};
    if(reservation.status!=='acquired')throw Object.assign(new Error('Operation in progress'),{status:409});
    try {
      await provider.upload({objectId:reservation.objectId,audio,signal});
      const songId=await repository.finalize({actor,operationId,fingerprint,token:reservation.token,declaration,digest,size:audio.length});
      return {songId:requireCommittedSongId(songId),replayed:false};
    } catch(error) {
      // A failed response is not proof of rollback. Never delete the provider object here.
      const result=await repository.lookup({actor,operationId,fingerprint}).catch(()=>null);
      // A malformed acknowledgement is not proof of a committed track.
      if(result?.status==='committed' && isCanonicalSongId(result.songId))
        return {songId:result.songId,replayed:true};
      throw error;
    }
  }};
}
