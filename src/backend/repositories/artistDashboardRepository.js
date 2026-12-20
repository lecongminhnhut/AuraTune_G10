import {StudioError,createArtistTrackRepository} from './artistTrackRepository.js';

export const DASHBOARD_WINDOWS=[7,30];
const DAY_MS=86_400_000;
// Vietnam has no daylight saving time, so a fixed offset gives stable day buckets.
const TIME_ZONE_OFFSET_MS=7*3_600_000;
const HISTORY_PAGE=1000;
const HISTORY_MAX_ROWS=200_000;
const MAX_SONGS=50;

const count=value=>{const number=typeof value==='string' && /^\d+$/.test(value)?Number(value):value;return Number.isSafeInteger(number) && number>=0?number:null;};
const safeImage=value=>{try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}};
const localDay=time=>new Date(time+TIME_ZONE_OFFSET_MS).toISOString().slice(0,10);

export function dashboardWindow(days,now=new Date()) {
  const localMidnight=Math.floor((now.getTime()+TIME_ZONE_OFFSET_MS)/DAY_MS)*DAY_MS-TIME_ZONE_OFFSET_MS;
  const start=localMidnight-(days-1)*DAY_MS;
  return {start:new Date(start),dates:Array.from({length:days},(_,index)=>localDay(start+index*DAY_MS))};
}

async function readWindowPlays(client,songIds,start) {
  const rows=[];
  for(let offset=0;offset<HISTORY_MAX_ROWS;offset+=HISTORY_PAGE) {
    const {data,error}=await client.from('listening_history').select('song_key:song_id::text,user_id,played_at')
      .in('song_id',songIds).gte('played_at',start.toISOString()).order('history_id',{ascending:true}).range(offset,offset+HISTORY_PAGE-1);
    if(error || !Array.isArray(data))throw Error('History unavailable');
    rows.push(...data);
    if(data.length<HISTORY_PAGE)return {rows,complete:true};
  }
  return {rows,complete:false};
}

// The signed-in account is resolved to its linked artist by the same SQL
// authorization as the rest of Studio (session, ban, role and link checks).
// Every query below is scoped to that artist id; callers cannot pass another.
export function createArtistDashboardRepository({
  getClient=async()=>(await import('../../database/supabaseClient.js')).supabase,
  trackRepository=createArtistTrackRepository({getClient}),
  now=()=>new Date(),
}={}) {
  return {async read(actor,days) {
    if(!DASHBOARD_WINDOWS.includes(days))throw new StudioError(400,'VALIDATION_ERROR');
    const identity=await trackRepository.read(actor,'identity');
    try {
      const client=await getClient();if(!client)throw Error('Unavailable');
      const songsResult=await client.from('songs').select('*,song_key:song_id::text,manager_key:management_artist_id::text').eq('management_artist_id',identity.id).is('deleted_at',null);
      if(songsResult.error || !Array.isArray(songsResult.data))throw Error('Songs unavailable');
      const songs=songsResult.data.filter(row=>row.manager_key===identity.id && typeof row.song_key==='string' && row.deleted_at==null && typeof row.title==='string' && row.title.trim());

      let followers=null;
      try {
        const result=await client.from('user_follows_artist').select('artist_id',{count:'exact',head:true}).eq('artist_id',identity.id);
        if(!result.error)followers=count(result.count);
      } catch {followers=null;}

      const {start,dates}=dashboardWindow(days,now());
      const ids=songs.map(row=>row.song_key);const owned=new Set(ids);
      let history=null;
      if(ids.length) {
        try {history=await readWindowPlays(client,ids,start);} catch {history=null;}
      } else history={rows:[],complete:true};

      const perSong=new Map();const perDay=new Map(dates.map(date=>[date,0]));const listeners=new Set();
      if(history) for(const row of history.rows) {
        const songId=row.song_key;const time=Date.parse(row.played_at);
        if(!owned.has(songId) || !Number.isFinite(time) || time<start.getTime())continue;
        perSong.set(songId,(perSong.get(songId)??0)+1);
        const day=localDay(time);if(perDay.has(day))perDay.set(day,perDay.get(day)+1);
        if(row.user_id!=null)listeners.add(String(row.user_id));
      }

      const status=row=>row.admin_restricted===true?'restricted':row.artist_preference==='active' && identity.profileVisibility==='public'?'public':'hidden';
      const tracks=songs.map(row=>({
        id:row.song_key,title:row.title.trim(),coverUrl:safeImage(row.image_url ?? row.cover_url),
        durationSeconds:count(row.duration),totalPlays:count(row.total_plays),
        windowPlays:history?perSong.get(row.song_key)??0:null,status:status(row),
      })).sort((a,b)=>(b.totalPlays??-1)-(a.totalPlays??-1) || (b.windowPlays??0)-(a.windowPlays??0) || a.title.localeCompare(b.title));
      const knownPlays=tracks.map(track=>track.totalPlays).filter(value=>value!==null);

      return {
        artist:{id:identity.id,name:identity.name,imageUrl:identity.imageUrl,profileVisibility:identity.profileVisibility},
        window:{days,from:dates[0],to:dates.at(-1),timeZone:'Asia/Ho_Chi_Minh'},
        history:{available:Boolean(history),complete:history?.complete ?? false},
        totals:{
          tracks:tracks.length,publicTracks:tracks.filter(track=>track.status==='public').length,
          totalPlays:knownPlays.length===tracks.length?knownPlays.reduce((sum,value)=>sum+value,0):null,
          followers,windowPlays:history?[...perSong.values()].reduce((sum,value)=>sum+value,0):null,
          windowListeners:history?listeners.size:null,
        },
        songs:tracks.slice(0,MAX_SONGS),
        daily:history?dates.map(date=>({date,plays:perDay.get(date)})):null,
      };
    } catch(error) {if(error instanceof StudioError)throw error;throw new StudioError(500,'INTERNAL_ERROR');}
  }};
}
