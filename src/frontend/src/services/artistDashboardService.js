import {apiFetch} from './sessionApiClient.js';
import {validArtistId} from './artistProfileService.js';

export const DASHBOARD_WINDOWS=[7,30];
const count=value=>Number.isSafeInteger(value) && value>=0;
const countOrNull=value=>value===null || count(value);
const day=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const image=value=>{try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}};

function failure(kind) {return Object.assign(Error('Dashboard unavailable'),{kind});}

// Strict projection of GET /studio/me/dashboard; anything unexpected is "unavailable".
export function parseDashboard(data,days) {
  const totals=data?.totals;
  if(!validArtistId(data?.artist?.id) || typeof data.artist.name!=='string' || !data.artist.name.trim()
    || !['public','hidden','unreviewed'].includes(data.artist.profileVisibility)
    || data.window?.days!==days || !day(data.window.from) || !day(data.window.to)
    || typeof data.history?.available!=='boolean'
    || !count(totals?.tracks) || !count(totals.publicTracks) || !['totalPlays','followers','windowPlays','windowListeners'].every(key=>countOrNull(totals[key]))
    || !Array.isArray(data.songs) || !(data.daily===null || Array.isArray(data.daily) && data.daily.length===days))throw failure('unavailable');
  const seen=new Set();
  const songs=data.songs.map(song=>{
    if(!validArtistId(song?.id) || seen.has(song.id) || typeof song.title!=='string' || !song.title.trim()
      || !countOrNull(song.totalPlays) || !countOrNull(song.windowPlays) || !countOrNull(song.durationSeconds)
      || !['public','hidden','restricted'].includes(song.status))throw failure('unavailable');
    seen.add(song.id);
    return {id:song.id,title:song.title,coverUrl:image(song.coverUrl),durationSeconds:song.durationSeconds,totalPlays:song.totalPlays,windowPlays:song.windowPlays,status:song.status};
  });
  const daily=data.daily===null?null:data.daily.map(entry=>{
    if(!day(entry?.date) || !count(entry.plays))throw failure('unavailable');
    return {date:entry.date,plays:entry.plays};
  });
  return {
    artist:{id:data.artist.id,name:data.artist.name,imageUrl:image(data.artist.imageUrl),profileVisibility:data.artist.profileVisibility},
    window:{days,from:data.window.from,to:data.window.to},
    history:{available:data.history.available,complete:data.history.complete===true},
    totals:{tracks:totals.tracks,publicTracks:totals.publicTracks,totalPlays:totals.totalPlays,followers:totals.followers,windowPlays:totals.windowPlays,windowListeners:totals.windowListeners},
    songs,daily,
  };
}

export function createArtistDashboardApi({request=apiFetch}={}) {
  return {async read(days,{signal}={}) {
    if(!DASHBOARD_WINDOWS.includes(days))throw failure('unavailable');
    let response;
    try {response=await request('/studio/me/dashboard?days='+days,{signal,cache:'no-store'});}
    catch(error) {if(error?.name==='AbortError')throw error;throw failure('unavailable');}
    if(response.status===401)throw failure('auth');
    if(response.status===403)throw failure('denied');
    let body;try{body=await response.json();}catch{throw failure('unavailable');}
    if(!response.ok || body?.success!==true || body.error!==null)throw failure('unavailable');
    return parseDashboard(body.data,days);
  }};
}

export const artistDashboardApi=createArtistDashboardApi();
