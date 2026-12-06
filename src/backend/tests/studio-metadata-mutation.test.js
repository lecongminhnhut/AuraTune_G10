import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createStudioDatabase} from './fixtures/studioDatabase.mjs';

test('metadata updates own track and preserves restrictions and legacy data',async()=>{const db=await createStudioDatabase();try{
 await db.exec(await readFile(new URL('../../database/migrations/012_artist_studio_metadata.sql',import.meta.url),'utf8'));
 const albums=(await db.query("SELECT artist_studio_albums('account-a','session-a',NULL) result")).rows[0].result;
 assert.equal(albums.complete,true);assert.equal(albums.albums.length,1);assert.equal(albums.albums[0].title,'Own album');
 await assert.rejects(db.query("SELECT artist_studio_albums('listener','session-listener',NULL)"));
 await db.exec("UPDATE songs SET admin_restricted=true WHERE title='Owned active'");
 const id=(await db.query("SELECT song_id FROM songs WHERE title='Owned active'")).rows[0].song_id;
 const update=(patch,actor='account-a',session='session-a')=>db.query('SELECT artist_studio_update_metadata($1,$2,$3,$4,$5::jsonb)',[actor,session,null,id,JSON.stringify(patch)]);
 await update({title:'New name',genre:'chill',durationSeconds:0,albumId:null});
 const row=(await db.query('SELECT title,genre,duration,album_id,admin_restricted,total_plays FROM songs WHERE song_id=$1',[id])).rows[0];
 assert.equal(row.title,'New name');assert.equal(row.duration,0);assert.equal(row.album_id,null);assert.equal(row.admin_restricted,true);assert.equal(row.total_plays,7);
 await assert.rejects(update({albumId:'2'}));await assert.rejects(update({admin_restricted:false}));await assert.rejects(update({title:'X'},'account-b','session-b'));
 await db.exec("UPDATE user_sessions SET is_revoked=true WHERE session_id='session-a'");await assert.rejects(update({title:'Blocked'}));
 await db.exec("UPDATE user_sessions SET is_revoked=false WHERE session_id='session-a'; UPDATE users SET is_banned=true WHERE user_id='account-a'");await assert.rejects(update({title:'Blocked'}));
 await db.exec("UPDATE users SET is_banned=false WHERE user_id='account-a'; UPDATE songs SET deleted_at=now() WHERE title='New name'");await assert.rejects(update({title:'Restored'}));
 assert.equal((await db.query('SELECT title FROM songs WHERE song_id=$1',[id])).rows[0].title,'New name');
 assert.equal((await db.query("SELECT count(*)::int n FROM songs WHERE title='Legacy unreviewed' AND management_artist_id IS NULL")).rows[0].n,1);
 }finally{await db.close();}});
