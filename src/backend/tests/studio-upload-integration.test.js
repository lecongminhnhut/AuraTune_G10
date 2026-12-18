import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import jwt from 'jsonwebtoken';
import {JWT_SECRET} from '../utils/authHelpers.js';
const container=process.env.STUDIO_UPLOAD_INTEGRATION_CONTAINER;
if(container && !/^auratune-093-foundation-[a-z0-9-]+$/.test(container))throw Error('Disposable container required');
function sql(input){const p=spawnSync('docker',['exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d','fixture'],{input,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim();}
test('actual app multipart upload persists once, reconciles and streams controlled bytes',{skip:!container},async()=>{
 for (const binary of ['ffmpeg', 'ffprobe']) {
  const check = spawnSync(binary, ['-version'], { encoding: 'utf8', windowsHide: true });
  assert.equal(check.status, 0, `${binary} must be available on PATH for multipart integration: ${check.error?.message ?? check.stderr}`);
 }
 const source=await readFile(new URL('./foundation-compatibility.test.js',import.meta.url),'utf8');let setup=source.match(/await db\.exec\(`([\s\S]*?)`\);/)[1].replace('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;',()=>"DO $$ BEGIN IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF; IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF; IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF; END $$;");
 for(const f of ['003_artist_visibility.sql','004_artist_profile_read_policy.sql','005_artist_follows.sql','006_artist_studio_reads.sql'])setup+='\n'+await readFile(new URL('../../database/migrations/'+f,import.meta.url),'utf8');
 setup+='\n'+await readFile(new URL('../../../specs/090-artist-profile-studio/093-artist-track-management/preparation/upload-operation-candidate.sql',import.meta.url),'utf8');
 setup+='\n'+await readFile(new URL('./fixtures/local-upload-integration.sql',import.meta.url),'utf8');
 setup+="\nUPDATE artists SET artist_visibility='public' WHERE artist_id=7;";sql(setup);
 const firebaseCredentialPath=process.env.GOOGLE_APPLICATION_CREDENTIALS;
 process.env.GOOGLE_APPLICATION_CREDENTIALS='';
 process.env.STUDIO_LOCAL_CONTAINER=container;process.env.STUDIO_LOCAL_SIMULATE_LOST_COMMIT_ONCE='true';process.env.NODE_ENV='test';process.env.PORT='0';
 const {server}=await import('../server.js');if(!server.listening)await new Promise(resolve=>server.once('listening',resolve));
 try {
  const mp3=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=440:duration=0.3','-f','mp3','pipe:1'],{maxBuffer:1048576});assert.equal(mp3.status,0,mp3.stderr?.toString());
  const base=`http://127.0.0.1:${server.address().port}`;const token=jwt.sign({user_id:'canonical-id',session_id:'s'},JWT_SECRET,{expiresIn:'1h'});
  const metadata={title:'Fixture track',genre:'indie',duration:'0:00',albumId:'9',rights:{confirmed:true,type:'self_owned',attributionRequired:false}};
  const form=(values=metadata,bytes=mp3.stdout)=>{const f=new FormData();f.set('operationId','88888888-8888-4888-8888-888888888888');f.set('metadata',JSON.stringify(values));f.set('file',new Blob([bytes]),'test.mp3');return f;};
  assert.equal((await fetch(base+'/api/v1/studio/me/tracks',{method:'POST',body:form()})).status,401);
  const headers={Authorization:`Bearer ${token}`,'User-Agent':'device'};
  assert.equal((await fetch(base+'/api/v1/studio/me/tracks',{method:'POST',headers,body:form(metadata,Buffer.from('not audio'))})).status,400);
  assert.equal((await fetch(base+'/api/v1/studio/me/tracks',{method:'POST',headers,body:form({...metadata,rights:{...metadata.rights,confirmed:false}})})).status,400);
  const missing = await fetch(base+'/api/v1/studio/me/tracks',{method:'POST',headers,body:form({...metadata,albumId:'999'})});
  const missingBody = await missing.json();
  assert.equal(missing.status,404, JSON.stringify(missingBody));
  assert.equal(missingBody.error.code, 'NOT_FOUND');
  let id;for(let i=0;i<2;i++){const response=await fetch(base+'/api/v1/studio/me/tracks',{method:'POST',headers:{Authorization:`Bearer ${token}`,'User-Agent':'device'},body:form()});const body=await response.json();assert.equal(response.status,200,JSON.stringify(body));id=body.data.songId;}
  const stored=JSON.parse(sql(`SELECT json_build_object('count',count(*),'owner',min(s.management_artist_id)::text,'genre',min(s.genre),'duration',min(s.duration),'album',min(s.album_id)::text,'rights',bool_and(r.declaration->>'type'='self_owned'),'object',bool_and(o.provider_object_id='local/88888888-8888-4888-8888-888888888888')) FROM songs s JOIN local_upload_rights r USING(song_id) JOIN artist_upload_operation_candidate o USING(song_id) WHERE s.title='Fixture track';`));
  assert.deepEqual(stored,{count:1,owner:'7',genre:'indie',duration:0,album:'9',rights:true,object:true});
  const stream=await fetch(base+`/api/v1/songs/${id}/stream`,{headers:{Range:'bytes=0-9'}});assert.equal(stream.status,206);assert.equal((await stream.arrayBuffer()).byteLength,10);assert.equal(stream.headers.get('location'),null);
  assert.match(id, /^\d+$/);
  const lyricsUrl = base + `/api/v1/songs/${id}/lyrics`;
  const before = await fetch(lyricsUrl);
  assert.equal((await before.json()).data.has_lyrics, false);
  sql(`ALTER TABLE songs ADD COLUMN IF NOT EXISTS lyrics text;
       UPDATE songs SET lyrics = E'[00:00.00]Đầu đoạn thử\\n[00:00.15]Cuối đoạn thử' WHERE song_id = ${id};`);
  const timed = await fetch(lyricsUrl, { headers: { 'If-None-Match': before.headers.get('etag') } });
  assert.equal(timed.status, 200);
  assert.deepEqual((await timed.json()).data.synced, [{ time: 0, text: 'Đầu đoạn thử' }, { time: 0.15, text: 'Cuối đoạn thử' }]);
  assert.equal((await fetch(lyricsUrl, { headers: { 'If-None-Match': timed.headers.get('etag'), 'Cache-Control': 'max-age=0' } })).status, 304);
  sql(`UPDATE songs SET lyrics = E'[\\n {"time":0.15,"text":"Mốc JSON"}\\n]' WHERE song_id = ${id};`);
  const jsonLyrics = await fetch(lyricsUrl, { headers: { 'If-None-Match': timed.headers.get('etag') } });
  assert.deepEqual((await jsonLyrics.json()).data.synced, [{ time: 0.15, text: 'Mốc JSON' }]);
  sql(`UPDATE songs SET lyrics = 'Lời thường dùng cho fixture' WHERE song_id = ${id};`);
  const plain = (await (await fetch(lyricsUrl)).json()).data;
  assert.deepEqual(plain, { song_id: id, has_lyrics: true, synced: [], plain: 'Lời thường dùng cho fixture' });
  sql("UPDATE user_sessions SET is_revoked=true WHERE session_id='s'");assert.equal((await fetch(base+'/api/v1/studio/me/tracks',{method:'POST',headers,body:form()})).status,401);
 }finally{await new Promise(resolve=>server.close(resolve));delete process.env.STUDIO_LOCAL_CONTAINER;delete process.env.STUDIO_LOCAL_SIMULATE_LOST_COMMIT_ONCE;if(firebaseCredentialPath===undefined)delete process.env.GOOGLE_APPLICATION_CREDENTIALS;else process.env.GOOGLE_APPLICATION_CREDENTIALS=firebaseCredentialPath;}
});
