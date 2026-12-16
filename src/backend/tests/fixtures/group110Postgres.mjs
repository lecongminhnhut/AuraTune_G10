// Disposable-only SQL transport. Production controllers/repositories and SQL
// functions run unchanged; no network or shared service is used.
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {moderationSetupSql} from './adminSongDatabase.mjs';
export const GROUP110_CONTAINER='auratune-group110-final-local';
export function group110Database() {
 async function exec(input) {
  return new Promise((resolve,reject)=>{
   const child=spawn('docker',['exec','-i',GROUP110_CONTAINER,'psql','-X','-q','-At','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','postgres']);let out='',err='';
   child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>err+=v);child.on('error',reject);child.on('close',code=>{if(code){const error=Error(err.match(/ERROR:[^\n]*/)?.[0]||'Disposable SQL failed');error.code=/ERROR:\s+([A-Z0-9]{5}):/.exec(err)?.[1];reject(error);}else resolve(out.trim());});child.stdin.end(input);
  });
 }
 const literal=v=>v===null||v===undefined?'NULL':typeof v==='boolean'?String(v):"'"+String(v).replaceAll("'","''")+"'";
 async function query(sql,params=[]) {
  const bound=sql.replace(/\$(\d+)/g,(_m,index)=>literal(params[Number(index)-1]));
  const cte=/^(WITH \w+ AS \([\s\S]*\)) SELECT ([\s\S]+)$/.exec(bound);
  const result=await exec(cte?`${cte[1]} SELECT COALESCE(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM (SELECT ${cte[2]}) r;`:`SELECT COALESCE(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM (${bound}) r;`);
  return {rows:JSON.parse(result)};
 }
 return {exec,query};
}
export async function setupGroup110(db) {
 const migration=async name=>readFile(new URL('../../../database/migrations/'+name,import.meta.url),'utf8');
 const admin=await migration('017_admin_user_management.sql');
 let sql=await moderationSetupSql({complete:true});
 sql=sql.replace('CREATE ROLE service_role;','CREATE ROLE service_role;GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;');
 sql=sql.replace(admin,()=>`CREATE TABLE fixture_before110 AS SELECT song_id,title,audio_url,total_plays FROM songs;
   INSERT INTO users(id,user_id,email,display_name,role,is_banned) VALUES('legacy','legacy','legacy@fixture.invalid','Legacy banned','user',true);
   INSERT INTO user_sessions(session_id,user_id,refresh_token_hash,expires_at,inactive_at) VALUES('legacy-session','legacy','legacy-fixture-hash',now()+interval '1 day',now()+interval '1 day');
   ${admin}`);
 await db.exec(sql+await migration('019_admin_platform_statistics.sql'));
}
export function group110Rpc(db) {
 const shapes={admin_user_list:['p_q','p_role','p_banned','p_page'],admin_user_set_ban:['p_target','p_banned','p_reason'],admin_song_list:['p_q','p_restricted','p_page'],admin_song_moderate:['p_song_id','p_action','p_reason'],admin_platform_stats:[],artist_studio_read:['p_section'],artist_studio_lifecycle:['p_song_id','p_action','p_preference']};
 return {async rpc(name,args) {
  if(!Object.hasOwn(shapes,name))throw Error('Unexpected fixture RPC');
  const values=['p_user_id','p_session_id','p_device',...shapes[name]].map(key=>args[key]);
  try{return {data:(await db.query(`SELECT public.${name}(${values.map((_v,i)=>'$'+(i+1)).join(',')}) result`,values)).rows[0].result,error:null};}
  catch(error){return {data:null,error:{code:error.code}};}
 }};
}
export function installGroup110Auth(context,auth,db) {
 const one=async(sql,values)=>(await db.query(sql,values)).rows[0]||null;
 const update=async(table,idColumn,id,patch)=>{
  const allowed={users:['failed_login_attempts','lockout_until'],user_sessions:['is_revoked','last_active_at','inactive_at','previous_token_hash','grace_expires_at','refresh_token_hash','expires_at']};
  const keys=Object.keys(patch);if(keys.some(k=>!allowed[table].includes(k)))throw Error('Unexpected fixture update');
  return one(`WITH updated AS (UPDATE ${table} SET ${keys.map((key,i)=>key+'=$'+(i+2)).join(',')} WHERE ${idColumn}=$1 RETURNING *) SELECT * FROM updated`,[id,...keys.map(k=>patch[k])]);
 };
 const methods={
  findUserByEmail:email=>one('SELECT * FROM users WHERE email=$1',[email]),findUserById:id=>one('SELECT * FROM users WHERE id=$1 OR user_id=$1',[id]),
  getOAuthLinksForUser:id=>db.query('SELECT * FROM oauth_links WHERE user_id=$1',[id]).then(r=>r.rows),updateUser:(id,patch)=>update('users','id',id,patch),
  getActiveUserSessions:id=>db.query('SELECT * FROM user_sessions WHERE user_id=$1 AND NOT is_revoked AND expires_at>clock_timestamp() AND inactive_at>clock_timestamp()',[id]).then(r=>r.rows),
  createSession:row=>{const keys=Object.keys(row);return one(`WITH inserted AS (INSERT INTO user_sessions(${keys.join(',')}) VALUES(${keys.map((_k,i)=>'$'+(i+1)).join(',')}) RETURNING *) SELECT * FROM inserted`,Object.values(row));},
  findSessionById:id=>one('SELECT * FROM user_sessions WHERE session_id=$1',[id]),
  findSessionByTokenHash:hash=>one('SELECT * FROM user_sessions WHERE refresh_token_hash=$1',[hash]),findSessionByPreviousTokenHash:hash=>one('SELECT * FROM user_sessions WHERE previous_token_hash=$1',[hash]),
  updateSession:(id,patch)=>update('user_sessions','session_id',id,patch),
  rotateSessionToken:async(id,hash,patch)=>{const current=await methods.findSessionById(id);if(!current||current.is_revoked||current.refresh_token_hash!==hash)return null;return methods.updateSession(id,patch);},
 };
 for(const [name,fn] of Object.entries(methods))context.mock.method(auth,name,fn);
}
