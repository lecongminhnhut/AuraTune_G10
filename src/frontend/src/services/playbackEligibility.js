import {fetchSongMetadata,isCatalogSongId} from './songApi.js';
// New starts/repeats must revalidate even when the browser already has audio bytes.
// Existing in-progress playback is not polled or forcibly stopped.
export async function verifyPlaybackStart(track,lookup=fetchSongMetadata) {
  if(!isCatalogSongId(track.id))return true;
  try {
    const song=await lookup(String(track.id),{playbackOnly:true});
    return song?.is_active===true&&String(song.id??song.song_id)===String(track.id);
  }catch{return false;}
}
