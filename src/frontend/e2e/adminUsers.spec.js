import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import express from '../../backend/node_modules/express/index.js';
import jwt from '../../backend/node_modules/jsonwebtoken/index.js';
import {JWT_SECRET} from '../../backend/utils/authHelpers.js';
import {createAdminUserDatabase,adminUserSqlClient} from '../../backend/tests/fixtures/adminUserDatabase.mjs';
import {createAdminUserRepository} from '../../backend/repositories/adminUserRepository.js';
import {createAdminUserRouter} from '../../backend/routes/adminUserRoutes.js';

test('disposable browser directory, paging, confirmed ban/unban, errors and session replacement',{timeout:60000},async()=>{
  let db,apiServer,vite,browser,page;
  try {
    db=await createAdminUserDatabase();
    const repository=createAdminUserRepository({getClient:async()=>adminUserSqlClient(db)});
    let failAction=false;
    const app=express();app.use(express.json());
    app.use('/api/v1/admin/users',(_req,res,next)=>{if(failAction)return res.status(500).json({success:false,error:{code:'INTERNAL_ERROR'}});next();});
    app.use('/api/v1/admin/users',createAdminUserRouter(repository));
    apiServer=app.listen(0,'127.0.0.1');await new Promise(resolve=>apiServer.once('listening',resolve));
    vite=await createServer({logLevel:'silent',server:{host:'127.0.0.1',port:0}});await vite.listen();
    const origin=`http://127.0.0.1:${vite.httpServer.address().port}`;
    browser=await chromium.launch({headless:true});page=await browser.newPage();page.setDefaultTimeout(10000);
    await page.addInitScript(({token})=>{window.fixtureToken=token;window.fixtureIdentity='admin/session-admin';},{token:jwt.sign({user_id:'admin',session_id:'session-admin'},JWT_SECRET,{expiresIn:'1h'})});
    await page.route('**/api/v1/admin/users**',async route=>{
      const url=new URL(route.request().url());
      const response=await route.fetch({url:`http://127.0.0.1:${apiServer.address().port}${url.pathname}${url.search}`,headers:{...route.request().headers(),'user-agent':'fixture-browser'}});
      await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':origin,'access-control-allow-credentials':'true'}});
    });
    await page.goto(origin+'/e2e/fixtures/adminUsers.html');
    await page.getByLabel('Tìm tài khoản',{exact:true}).fill('page-');
    await page.getByRole('row').filter({hasText:'page-1@fixture.test'}).waitFor();
    await page.getByRole('button',{name:'Trang sau',exact:true}).click();
    await page.getByText('Trang 2',{exact:true}).waitFor();
    await page.getByRole('row').filter({hasText:'page-25@fixture.test'}).waitFor();
    await page.getByLabel('Tìm tài khoản',{exact:true}).fill('account-a');
    const row=page.getByRole('row').filter({hasText:'account-a@fixture.test'});await row.waitFor();
    await row.getByRole('button',{name:'Khóa',exact:true}).click();
    await page.getByLabel('Lý do khóa',{exact:true}).fill('Browser fixture violation');
    await page.getByRole('button',{name:'Xác nhận',exact:true}).click();
    await row.getByRole('button',{name:'Mở khóa',exact:true}).waitFor();
    assert.equal((await db.query("SELECT ban_reason FROM users WHERE user_id='account-a'")).rows[0].ban_reason,'Browser fixture violation');
    assert.equal((await db.query("SELECT is_revoked FROM user_sessions WHERE session_id='session-a'")).rows[0].is_revoked,true);
    await row.getByRole('button',{name:'Mở khóa',exact:true}).click();await page.getByRole('button',{name:'Xác nhận',exact:true}).click();
    await row.getByRole('button',{name:'Khóa',exact:true}).waitFor();
    assert.equal((await db.query("SELECT is_revoked FROM user_sessions WHERE session_id='session-a'")).rows[0].is_revoked,true);
    failAction=true;await row.getByRole('button',{name:'Khóa',exact:true}).click();await page.getByRole('button',{name:'Xác nhận',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'Chưa xác định'}).waitFor();
    failAction=false;await page.getByRole('button',{name:'Thử lại',exact:true}).click();await row.waitFor();
    await page.evaluate(()=>{window.fixtureIdentity='replacement';});
    await page.getByRole('button',{name:'Tải lại',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'quyền quản trị'}).waitFor();assert.equal(await page.getByRole('table').count(),0);
  } catch(error) {
    if(page)await page.screenshot({path:'/tmp/auratune-111-browser-failure.png'});
    throw error;
  } finally {
    await browser?.close();await vite?.close();if(apiServer)await new Promise(resolve=>apiServer.close(resolve));await db?.close();
  }
});
