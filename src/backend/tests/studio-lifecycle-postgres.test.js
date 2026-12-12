import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const container=process.env.STUDIO_LIFECYCLE_PG_CONTAINER;
if(container && container!=='auratune-lifecycle-093-local')throw Error('Only the dedicated disposable fixture container is permitted');
function sql(input){return execFileSync('docker',['exec','-i',container,'psql','-X','-U','postgres','-d','fixture','-v','ON_ERROR_STOP=1','-At'],{input,encoding:'utf8'}).trim();}
test('disposable PostgreSQL lifecycle: authorization, state, preservation and rollback',{skip:!container},async()=>{
  const source=await readFile(new URL('./foundation-compatibility.test.js',import.meta.url),'utf8');
  const fixture=source.match(/await db\.exec\(`([\s\S]*?)`\);/)[1];
  const migrations=await Promise.all(['003_artist_visibility.sql','004_artist_profile_read_policy.sql','005_artist_follows.sql','006_artist_studio_reads.sql','012_artist_studio_metadata.sql'].map(f=>readFile(new URL('../../database/migrations/'+f,import.meta.url),'utf8')));
  const lifecycle=await readFile(new URL('../../database/migrations/013_artist_studio_lifecycle.sql',import.meta.url),'utf8');
  sql(fixture+'\n'+migrations.slice(0,4).join('\n')+'\nALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO anon,authenticated;\n'+migrations[4]+'\n'+lifecycle);
  assert.equal(sql("SELECT has_function_privilege('anon','public.artist_studio_lifecycle(text,text,text,bigint,text,text)','EXECUTE')::text || ':' || has_function_privilege('authenticated','public.artist_studio_update_metadata(text,text,text,bigint,jsonb)','EXECUTE')::text || ':' || has_function_privilege('service_role','public.artist_studio_lifecycle(text,text,text,bigint,text,text)','EXECUTE')::text"),'false:false:true');
  assert.throws(()=>sql("SET ROLE anon; SELECT artist_studio_lifecycle('canonical-id','s','device',12,'delete',NULL);"));
  assert.throws(()=>sql("SET ROLE authenticated; SELECT artist_studio_update_metadata('canonical-id','s','device',12,'{\"title\":\"Denied\"}'::jsonb);"));
  sql("UPDATE songs SET management_artist_id=7,artist_preference='active',admin_restricted=true WHERE song_id=12;");
  sql("SET ROLE service_role; SELECT artist_studio_update_metadata('canonical-id','s','device',12,'{\"title\":\"Updated\"}'::jsonb); RESET ROLE;");
  assert.equal(sql('SELECT title FROM songs WHERE song_id=12'),'Updated');
  const call="SELECT artist_studio_lifecycle('canonical-id','s','device',12,";
  sql(call+"'visibility','hidden');"+call+"'visibility','active');");
  assert.equal(sql('SELECT artist_preference || \':\' || admin_restricted::text FROM songs WHERE song_id=12'), 'active:true');
  sql('BEGIN;'+call+"'delete',NULL);ROLLBACK;");assert.equal(sql('SELECT deleted_at IS NULL FROM songs WHERE song_id=12'),'t');
  sql(call+"'delete',NULL);");assert.equal(sql('SELECT (deleted_at IS NOT NULL)::text || \':\' || total_plays::text || \':\' || (SELECT count(*) FROM listening_history)::text FROM songs WHERE song_id=12'),'true:42:1');
  assert.throws(()=>sql(call+"'visibility','active');"));
});
