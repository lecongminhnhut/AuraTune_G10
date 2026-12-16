import {test} from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {readFile} from 'node:fs/promises';
import {moderationSetupSql} from './fixtures/adminSongDatabase.mjs';
const container=process.env.ADMIN_STATS_PG_CONTAINER;
if(container&&container!=='auratune-stats-113-local')throw Error('Dedicated disposable statistics container required');
async function sql(text){return new Promise((resolve,reject)=>{const child=spawn('docker',['exec','-i',container,'psql','-X','-U','postgres','-At','-v','ON_ERROR_STOP=1']);let out='',err='';child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>err+=v);child.on('error',reject);child.on('close',code=>code?reject(Error(err)):resolve(out.trim()));child.stdin.end(text);});}
test('real PostgreSQL exact aggregates, retained events, partial source failure and browser-role denial',{skip:!container},async()=>{
 await sql(await moderationSetupSql()+await readFile(new URL('../../database/migrations/019_admin_platform_statistics.sql',import.meta.url),'utf8'));
 const read="SELECT admin_platform_stats('admin','s-admin','fixture-browser')";
 await sql("INSERT INTO listening_history(history_id,user_id,song_id) SELECT n,'owner',2 FROM generate_series(2,2001)n;UPDATE songs SET deleted_at=now() WHERE song_id=2;");
 let result=JSON.parse(await sql(read));assert.equal(result.metrics.plays.value,'2001');assert.equal(result.metrics.users.value,'4');
 await sql('ALTER TABLE listening_history RENAME TO unavailable_history');result=JSON.parse(await sql(read));assert.equal(result.metrics.plays.status,'unavailable');assert.equal(result.metrics.users.value,'4');
 for(const role of ['anon','authenticated'])await assert.rejects(sql(`SET ROLE ${role};${read}`));
 assert.equal(await sql('SELECT 9007199254740993::bigint::text'),'9007199254740993');
});
