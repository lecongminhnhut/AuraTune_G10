import {readFile} from 'node:fs/promises';
import {createStudioDatabase} from './studioDatabase.mjs';
export async function createAdminUserDatabase({beforeMigration}={}) {
  const db=await createStudioDatabase();
  try {
    await db.exec(`ALTER TABLE users ADD COLUMN email text,ADD COLUMN display_name text,
      ADD COLUMN created_at timestamptz NOT NULL DEFAULT '2026-01-01',ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
      UPDATE users SET email=user_id||'@fixture.test',display_name=user_id;
      ALTER TABLE user_sessions ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
      INSERT INTO user_follows_artist(user_id,artist_id) VALUES('account-a',9007199254740993);
      CREATE TABLE listening_history(history_id bigint PRIMARY KEY,user_id text REFERENCES users(user_id),song_id bigint REFERENCES songs(song_id));
      INSERT INTO listening_history VALUES(1,'account-a',2);
      INSERT INTO users(user_id,id,role,email,display_name) SELECT 'page-'||lpad(n::text,2,'0'),'internal-'||n,'user','page-'||n||'@fixture.test','Person '||n FROM generate_series(1,25)n;
      UPDATE users SET display_name='Literal %_ Test' WHERE user_id='page-01';
      `);
    await beforeMigration?.(db);
    await db.exec(await readFile(new URL('../../../database/migrations/017_admin_user_management.sql',import.meta.url),'utf8'));
    return db;
  } catch(error){await db.close();throw error;}
}
export function adminUserSqlClient(db) {
  return {async rpc(name,args) {
    let sql,values=[args.p_user_id,args.p_session_id,args.p_device];
    if(name==='admin_user_list') {
      sql='SELECT admin_user_list($1,$2,$3,$4,$5,$6,$7) AS result';values.push(args.p_q,args.p_role,args.p_banned,args.p_page);
    } else if(name==='admin_user_set_ban') {
      sql='SELECT admin_user_set_ban($1,$2,$3,$4,$5,$6) AS result';values.push(args.p_target,args.p_banned,args.p_reason);
    } else throw Error('Unexpected RPC');
    try{return {data:(await db.query(sql,values)).rows[0].result,error:null};}
    catch(error){return {data:null,error:{code:error.code}};}
  }};
}
