import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import express from '../../backend/node_modules/express/index.js';
import jwt from '../../backend/node_modules/jsonwebtoken/index.js';
import {Readable} from 'node:stream';
import {JWT_SECRET} from '../../backend/utils/authHelpers.js';
import {createAdminSongDatabase,adminSongSqlClient,moderationCatalogClient} from '../../backend/tests/fixtures/adminSongDatabase.mjs';
import {createAdminSongRepository} from '../../backend/repositories/adminSongRepository.js';
import {createAdminSongRouter} from '../../backend/routes/adminSongRoutes.js';
import {createArtistTrackRepository} from '../../backend/repositories/artistTrackRepository.js';
import {createStudioRouter} from '../../backend/routes/studioRoutes.js';
import {createSongRouter} from '../../backend/routes/songRoutes.js';
import {findSongById,listCatalogSongs} from '../../backend/repositories/songRepository.js';

test('Chromium: real moderation persistence, public exclusion, private owner reason, restoration and recovery',{timeout:60000},async()=>{
  let db,server,vite,browser,page;let failWrites=false;
  try {
    db=await createAdminSongDatabase();const client=moderationCatalogClient(db);
    const app=express();app.use(express.json());
    app.use('/api/v1/admin/songs',(req,res,next)=>{if(failWrites&&req.method==='PUT')return res.status(500).json({success:false,error:{code:'INTERNAL_ERROR'}});next();});
    app.use('/api/v1/admin/songs',createAdminSongRouter(createAdminSongRepository({getClient:async()=>adminSongSqlClient(db)})));
    app.use('/api/v1/studio',createStudioRouter(createArtistTrackRepository({getClient:async()=>adminSongSqlClient(db)})));
    app.use('/api/v1/songs',createSongRouter({lookup:id=>findSongById(id,{client}),listCatalog:options=>listCatalogSongs({...options,client}),managedMedia:{open:async()=>({size:4,contentType:'audio/mpeg',createReadStream:({start,end})=>Readable.from(Buffer.from('test').subarray(start,end+1))})}}));
    server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
    vite=await createServer({logLevel:'silent',server:{host:'127.0.0.1',port:0}});await vite.listen();const origin=`http://127.0.0.1:${vite.httpServer.address().port}`;
    browser=await chromium.launch({headless:true});const context=await browser.newContext();page=await context.newPage();page.setDefaultTimeout(10000);
    await context.route('**/api/v1/**',async route=>{
      const url=new URL(route.request().url());const response=await route.fetch({url:`http://127.0.0.1:${server.address().port}${url.pathname}${url.search}`,headers:{...route.request().headers(),'user-agent':'fixture-browser'}});
      await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':origin,'access-control-allow-credentials':'true'}});
    });
    const init=async(p,user)=>p.addInitScript(({token,user})=>{window.fixtureToken=token;window.fixtureIdentity=user+'/s-'+user;},{token:jwt.sign({user_id:user,session_id:'s-'+user},JWT_SECRET,{expiresIn:'1h'}),user});
    await init(page,'admin');await page.goto(origin+'/e2e/fixtures/adminSongs.html');
    await page.getByLabel('Tìm bài hát',{exact:true}).fill('Owned active');const row=page.getByRole('listitem').filter({hasText:'Owned active'});await row.waitFor();
    await row.getByText('Thông tin quyền phân phối',{exact:true}).click();await row.getByText('Giấy phép / cho phép: Fixture license',{exact:true}).waitFor();
    await row.getByRole('button',{name:'Hạn chế',exact:true}).click();await page.getByLabel('Lý do hạn chế',{exact:true}).fill('Browser moderation reason');await page.getByRole('button',{name:'Xác nhận hạn chế',exact:true}).click();
    await row.getByRole('button',{name:'Gỡ hạn chế',exact:true}).waitFor();
    assert.equal((await db.query('SELECT moderation_reason FROM songs WHERE song_id=2')).rows[0].moderation_reason,'Browser moderation reason');
    const publicState=await page.evaluate(async()=>{
      const catalog=await (await fetch('http://localhost:5000/api/v1/songs?limit=20',{cache:'no-store'})).json();
      const stream=await fetch('http://localhost:5000/api/v1/songs/2/stream',{headers:{range:'bytes=0-1'},cache:'no-store'});
      return {ids:catalog.data.map(t=>t.song_id),status:stream.status,privateText:JSON.stringify(catalog)};
    });
    assert.equal(publicState.ids.includes('2'),false);assert.equal(publicState.status,410);assert.doesNotMatch(publicState.privateText,/Browser moderation reason|Fixture license/);
    const ownerPage=await context.newPage();await init(ownerPage,'owner');await ownerPage.goto(origin+'/e2e/fixtures/adminSongs.html?view=studio');await ownerPage.getByText('Owned active — Lý do hạn chế: Browser moderation reason',{exact:true}).waitFor();
    assert.equal((await ownerPage.locator('body').innerText()).includes('Fixture license'),false);
    const otherPage=await context.newPage();await init(otherPage,'other');await otherPage.goto(origin+'/e2e/fixtures/adminSongs.html?view=studio');await otherPage.getByText('Other track',{exact:true}).waitFor();assert.equal((await otherPage.locator('body').innerText()).includes('Browser moderation reason'),false);
    await row.getByRole('button',{name:'Gỡ hạn chế',exact:true}).click();await row.getByRole('button',{name:'Hạn chế',exact:true}).waitFor();
    assert.equal((await db.query('SELECT admin_restricted FROM songs WHERE song_id=2')).rows[0].admin_restricted,false);
    assert.equal(await page.evaluate(async()=> (await fetch('http://localhost:5000/api/v1/songs/2/stream',{headers:{range:'bytes=0-1'},cache:'no-store'})).status),206);
    await ownerPage.reload();await ownerPage.getByText('Owned active',{exact:true}).waitFor();assert.equal((await ownerPage.locator('body').innerText()).includes('Browser moderation reason'),false);
    failWrites=true;await row.getByRole('button',{name:'Hạn chế',exact:true}).click();await page.getByRole('button',{name:'Xác nhận hạn chế',exact:true}).click();await page.getByRole('alert').filter({hasText:'Chưa xác định'}).waitFor();
    failWrites=false;await page.getByRole('button',{name:'Thử lại',exact:true}).click();await row.waitFor();
    await page.evaluate(()=>{window.fixtureIdentity='replacement';});await page.getByRole('button',{name:'Tải lại',exact:true}).click();await page.getByRole('alert').filter({hasText:'quyền quản trị'}).waitFor();assert.equal(await page.getByRole('listitem').count(),0);
    assert.equal((await db.query('SELECT count(*)::int n FROM listening_history')).rows[0].n,1);
  }catch(error){if(page)await page.screenshot({path:'/tmp/auratune-112-browser-failure.png'});throw error;}
  finally{await browser?.close();await vite?.close();if(server)await new Promise(resolve=>server.close(resolve));await db?.close();}
});
