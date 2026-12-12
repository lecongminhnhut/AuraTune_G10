import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawn,spawnSync} from 'node:child_process';
const container=process.env.STUDIO_UPLOAD_MIGRATION_CONTAINER;
if(container && !/^auratune-093-foundation-[a-z0-9-]+$/.test(container))throw Error('Disposable container required');
function sql(input,ok=true){const p=spawnSync('docker',['exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d','fixture'],{input,encoding:'utf8'});assert.equal(p.status===0,ok,p.stderr);return p.stdout.trim();}
function concurrentSql(input){return new Promise((resolve,reject)=>{const p=spawn('docker',['exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d','fixture']);let out='',err='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>err+=x);p.on('error',reject);p.on('close',code=>code===0?resolve(out.trim()):reject(Error(err)));p.stdin.end(input);});}
test('upload migration reserves, authorizes, finalizes and preserves legacy data',{skip:!container},async()=>{
 const source=await readFile(new URL('./foundation-compatibility.test.js',import.meta.url),'utf8');let setup=source.match(/await db\.exec\(`([\s\S]*?)`\);/)[1];
 for(const f of ['003_artist_visibility.sql','004_artist_profile_read_policy.sql','005_artist_follows.sql','006_artist_studio_reads.sql','015_artist_studio_upload.sql'])setup+='\n'+await readFile(new URL('../../database/migrations/'+f,import.meta.url),'utf8');sql(setup);
 const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',worker='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',fp='c'.repeat(64);
 const reserve=`SELECT artist_upload_reserve('canonical-id','s','device','${id}','${fp}',9,'${worker}');`;
 assert.equal(JSON.parse(sql(reserve)).status,'acquired');
 const declaration=JSON.stringify({title:'Track',genre:'indie',durationSeconds:5,albumId:'9',rights:{confirmed:true,type:'self_owned',attributionRequired:false,source:null,permission:null,attribution:null}});
 const finalize=`SELECT artist_upload_finalize('canonical-id','s','device','${id}','${fp}','${worker}',1,'${declaration}'::jsonb);`;
 const song=sql(finalize);assert.match(song,/^\d+$/);assert.equal(sql(finalize),song);
 assert.equal(sql(`SELECT count(*) FROM songs WHERE song_id=${song} AND title='Track' AND management_artist_id=7 AND artist_preference='hidden' AND duration=5 AND genre='indie';`),'1');
 assert.equal(sql(`SELECT rights->>'type' FROM artist_upload_operations WHERE song_id=${song};`),'self_owned');
 assert.match(sql(`SELECT artist_upload_lookup('canonical-id','s','device','${id}','${fp}');`),/committed/);
 assert.equal(sql("SELECT count(*) FROM songs WHERE song_id=12 AND management_artist_id IS NULL AND total_plays=42"),'1');assert.equal(sql('SELECT count(*) FROM listening_history'),'1');
 const retryId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab';
 const reserveFor=w=>`SELECT artist_upload_reserve('canonical-id','s','device','${retryId}','${fp}',9,'${w}');`;
 assert.equal(JSON.parse(sql(reserveFor(worker))).token.fence,'1');
 sql(`UPDATE artist_upload_operations SET lease_expires_at=clock_timestamp()-interval '1 second' WHERE operation_id='${retryId}';`);
 const contenders=['cccccccc-cccc-4ccc-8ccc-cccccccccccc','dddddddd-dddd-4ddd-8ddd-dddddddddddd'];
 const outcomes=(await Promise.all(contenders.map(w=>concurrentSql(reserveFor(w))))).map(JSON.parse);
 assert.deepEqual(outcomes.map(x=>x.status).sort(),['acquired','busy']);
 const winner=outcomes.find(x=>x.status==='acquired');assert.equal(winner.token.fence,'2');
 const finalizeFor=(w,f)=>`SELECT artist_upload_finalize('canonical-id','s','device','${retryId}','${fp}','${w}',${f},'${declaration}'::jsonb);`;
 sql(finalizeFor(worker,1),false);
 const retriedSong=sql(finalizeFor(winner.token.worker,2));assert.equal(sql(finalizeFor(winner.token.worker,2)),retriedSong);
 sql(finalizeFor(worker,1),false);
 assert.equal(sql(`SELECT count(*) FROM artist_upload_operations WHERE operation_id='${retryId}' AND song_id=${retriedSong};`),'1');
 sql(`SET ROLE anon; SELECT artist_upload_media_object(${song});`,false);
 sql("UPDATE user_sessions SET is_revoked=true WHERE session_id='s'");sql(reserve,false);
});
