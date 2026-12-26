import {StudioError,createArtistTrackRepository} from './artistTrackRepository.js';
import {readArtistPlayStats} from './artistListeningRepository.js';
import {readLifetimeSongCounts} from './publicPlayCounts.js';

export const DASHBOARD_WINDOWS=[7,30];
const DAY_MS=86_400_000;
// Vietnam has no daylight saving time, so a fixed offset gives stable day buckets.
const TIME_ZONE_OFFSET_MS=7*3_600_000;
const EVENTS_PAGE=1000;
const EVENTS_MAX_ROWS=200_000;
const MAX_SONGS=50;

const count=value=>{const number=typeof value==='string' && /^\d+$/.test(value)?Number(value):value;return Number.isSafeInteger(number) && number>=0?number:null;};
const safeImage=value=>{try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}};
const localDay=time=>new Date(time+TIME_ZONE_OFFSET_MS).toISOString().slice(0,10);

export function dashboardWindow(days,now=new Date()) {
  const localMidnight=Math.floor((now.getTime()+TIME_ZONE_OFFSET_MS)/DAY_MS)*DAY_MS-TIME_ZONE_OFFSET_MS;
  const start=localMidnight-(days-1)*DAY_MS;
  return {start:new Date(start),dates:Array.from({length:days},(_,index)=>localDay(start+index*DAY_MS))};
}

// Both numbers of the window come from public_play_events (migrations 022 and 025, which must be
// applied before this dashboard is deployed): each recorded play is copied there on insert with
// its listener and stays when that listener deletes their own history.
//   Plays: every event. Unique listeners: distinct listener ids, so one person counts once
//   however often they played; an event whose history was deleted before 025 has no listener id
//   and counts as a play only. Listener ids are counted here and never returned.
// Lifetime plays come from the shared credit-based calculation.
// Ordered by time, so plays recorded meanwhile land on the last page and shift nothing.
async function readWindow(client,columns,songIds,start) {
  const rows=[];
  for(let offset=0;offset<EVENTS_MAX_ROWS;offset+=EVENTS_PAGE) {
    const {data,error}=await client.from('public_play_events').select(columns)
      .in('song_id',songIds).gte('played_at',start.toISOString())
      .order('played_at',{ascending:true}).order('event_id',{ascending:true}).range(offset,offset+EVENTS_PAGE-1);
    if(error || !Array.isArray(data))throw Object.assign(Error('public_play_events unavailable'),{code:error?.code});
    rows.push(...data);
    if(data.length<EVENTS_PAGE)return {rows,complete:true,hasListeners:columns.includes('listener_id')};
  }
  return {rows,complete:false,hasListeners:columns.includes('listener_id')};
}
const PLAY_COLUMNS='song_key:song_id::text,played_at';
async function readWindowEvents(client,songIds,start) {
  try {return await readWindow(client,PLAY_COLUMNS+',listener_id',songIds,start);}
  // Without migration 025 there is no listener column: plays are still exact, listeners unknown.
  catch(error) {if(error.code!=='42703')throw error;return readWindow(client,PLAY_COLUMNS,songIds,start);}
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
      const [songsResult,attribution]=await Promise.all([
        client.from('songs').select('*,song_key:song_id::text,manager_key:management_artist_id::text').eq('management_artist_id',identity.id).is('deleted_at',null),
        readArtistPlayStats(client,[identity.id]),
      ]);
      if(songsResult.error || !Array.isArray(songsResult.data))throw Error('Songs unavailable');
      const songs=songsResult.data.filter(row=>row.manager_key===identity.id && typeof row.song_key==='string' && row.deleted_at==null && typeof row.title==='string' && row.title.trim());

      let followers=null;
      try {
        const result=await client.from('user_follows_artist').select('artist_id',{count:'exact',head:true}).eq('artist_id',identity.id);
        if(!result.error)followers=count(result.count);
      } catch {followers=null;}

      const {start,dates}=dashboardWindow(days,now());
      const {songIds,playCount}=attribution.byArtist.get(identity.id);
      const credited=new Set(songIds.filter(id=>attribution.songs.get(id).deleted_at==null));
      const ids=[...new Set([...credited,...songs.map(row=>row.song_key)])];
      const uncreditedSongs=songs.filter(row=>!attribution.playCounts.has(row.song_key));
      const otherPlayCounts=await readLifetimeSongCounts(client,uncreditedSongs.map(row=>({song_id:row.song_key,total_plays:row.total_plays})));
      let plays=null;
      if(ids.length) {
        try {plays=await readWindowEvents(client,ids,start);} catch {plays=null;}
      } else plays={rows:[],complete:true,hasListeners:true};

      const perSong=new Map();const perDay=new Map(dates.map(date=>[date,0]));
      let windowPlays=0;
      if(plays) for(const row of plays.rows) {
        const songId=row.song_key;const time=Date.parse(row.played_at);
        if(!Number.isFinite(time) || time<start.getTime())continue;
        perSong.set(songId,(perSong.get(songId)??0)+1);
        if(!credited.has(songId))continue;
        windowPlays+=1;
        const day=localDay(time);if(perDay.has(day))perDay.set(day,perDay.get(day)+1);
      }
      const listeners=plays?.hasListeners?new Set(plays.rows.filter(row=>credited.has(row.song_key) && row.listener_id!=null).map(row=>String(row.listener_id))):null;

      const status=row=>row.admin_restricted===true?'restricted':row.artist_preference==='active' && identity.profileVisibility==='public'?'public':'hidden';
      const tracks=songs.map(row=>({
        id:row.song_key,title:row.title.trim(),coverUrl:safeImage(row.image_url ?? row.cover_url),
        durationSeconds:count(row.duration),totalPlays:attribution.playCounts.get(row.song_key) ?? otherPlayCounts.get(row.song_key) ?? null,
        windowPlays:plays?perSong.get(row.song_key)??0:null,status:status(row),
      })).sort((a,b)=>(b.totalPlays??-1)-(a.totalPlays??-1) || (b.windowPlays??0)-(a.windowPlays??0) || a.title.localeCompare(b.title));

      return {
        artist:{id:identity.id,name:identity.name,imageUrl:identity.imageUrl,profileVisibility:identity.profileVisibility},
        window:{days,from:dates[0],to:dates.at(-1),timeZone:'Asia/Ho_Chi_Minh'},
        // `history` describes the event source of the window numbers.
        history:{available:Boolean(plays),complete:plays?.complete ?? false},
        totals:{
          tracks:tracks.length,publicTracks:tracks.filter(track=>track.status==='public').length,
          totalPlays:playCount,
          followers,windowPlays:plays?windowPlays:null,
          windowListeners:listeners && plays.complete?listeners.size:null,
        },
        songs:tracks.slice(0,MAX_SONGS),
        daily:plays?dates.map(date=>({date,plays:perDay.get(date)})):null,
      };
    } catch(error) {if(error instanceof StudioError)throw error;throw new StudioError(500,'INTERNAL_ERROR');}
  }};
}
