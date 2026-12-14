import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';import {chromium} from 'playwright';
import express from '../../backend/node_modules/express/index.js';import jwt from '../../backend/node_modules/jsonwebtoken/index.js';
import {JWT_SECRET} from '../../backend/utils/authHelpers.js';
import {createAdminSongDatabase} from '../../backend/tests/fixtures/adminSongDatabase.mjs';
import {createAdminStatsRepository} from '../../backend/repositories/adminStatsRepository.js';
import {createAdminStatsRouter} from '../../backend/routes/adminStatsRoutes.js';
test('Chromium statistics SQL parity, refresh timestamp, independent failure/retry and denied session',{timeout:60000},async()=>{
 let db,server,vite,browser;
 try {
  db=await createAdminSongDatabase();await db.exec(await readFile(new URL('../../database/migrations/019_admin_platform_statistics.sql',import.meta.url),'utf8'));
  const repo=createAdminStatsRepository({getClient:async()=>({rpc:async(_name,args)=>{
   try{return {data:(await db.query('SELECT admin_platform_stats($1,$2,$3) result',[args.p_user_id,args.p_session_id,args.p_device])).rows[0].result};}catch(error){return {error:{code:error.code}};}
  }})});
  const app=express();app.use(express.json());app.use('/api/v1/admin/stats',createAdminStatsRouter(repo));server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  vite=await createServer({logLevel:'silent',server:{host:'127.0.0.1',port:0}});await vite.listen();const origin=`http://127.0.0.1:${vite.httpServer.address().port}`;
  browser=await chromium.launch({headless:true});const page=await browser.newPage();page.setDefaultTimeout(10000);
  await page.addInitScript(token=>{window.fixtureToken=token;window.fixtureIdentity='admin';},jwt.sign({user_id:'admin',session_id:'s-admin'},JWT_SECRET,{expiresIn:'1h'}));
  await page.route('**/api/v1/admin/stats',async route=>{const response=await route.fetch({url:`http://127.0.0.1:${server.address().port}/api/v1/admin/stats`,headers:{...route.request().headers(),'user-agent':'fixture-browser'}});await route.fulfill({response});});
  await page.goto(origin+'/e2e/fixtures/adminStats.html');
  const users=page.getByRole('article').filter({hasText:'Tổng người dùng'}),plays=page.getByRole('article').filter({hasText:'Lượt nghe được lưu giữ'});
  await users.locator('time').waitFor();const n=(await db.query('SELECT count(*)::text n FROM users')).rows[0].n;assert.match(await users.innerText(),new RegExp(n));
  assert.match(await plays.innerText(),/1/);const previous=await plays.locator('time').getAttribute('datetime');
  await db.exec("INSERT INTO listening_history(history_id,user_id,song_id) VALUES(2,'owner',2)");await page.getByRole('button').click();await plays.locator('time').waitFor();assert.match(await plays.innerText(),/2/);assert.notEqual(await plays.locator('time').getAttribute('datetime'),previous);
  await db.exec('ALTER TABLE listening_history RENAME TO unavailable_history');await page.getByRole('button').click();await plays.getByText('Chưa khả dụng',{exact:true}).waitFor();await users.locator('time').waitFor();
  await db.exec('ALTER TABLE unavailable_history RENAME TO listening_history');await page.getByRole('button').click();await plays.locator('time').waitFor();
  await db.exec("UPDATE users SET role='user' WHERE user_id='admin'");await page.getByRole('button').click();await page.getByRole('alert').waitFor();assert.equal(await page.getByRole('article').count(),0);
 }finally{await browser?.close();await vite?.close();if(server)await new Promise(r=>server.close(r));await db?.close();}
});
