import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdminUserApi} from './adminUserApi.js';
const user={user_id:'account',display_name:'Fixture',email:'fixture@test.invalid',role:'user',created_at:'2026-01-01',is_banned:false,ban_reason:null};
test('directory sends documented filters and projects only permitted fields',async()=>{
  const api=createAdminUserApi({request:async(path,options)=>{
    assert.equal(path,'/admin/users?page=2&q=fixture&role=user&is_banned=false');assert.equal(options.cache,'no-store');
    return Response.json({success:true,data:{users:[{...user,password_hash:'private'}],page:2,page_size:20,has_more:false}});
  }});
  assert.deepEqual((await api.list({page:2,q:' fixture ',role:'user',status:'false'})).users,[user]);
});
test('mutations never auto-replay and recognize confirmed state versus uncertain transport',async()=>{
  const api=createAdminUserApi({request:async(path,options)=>{
    assert.equal(path,'/admin/users/account/ban');assert.equal(options.retryUnauthorized,false);
    assert.deepEqual(JSON.parse(options.body),{reason:'Fixture reason'});
    return Response.json({success:true,data:{changed:true,user:{...user,is_banned:true,ban_reason:'Fixture reason'}}});
  }});
  assert.equal((await api.setBan('account',true,'Fixture reason')).changed,true);
  await assert.rejects(createAdminUserApi({request:async()=>{throw Error('offline');}}).setBan('account',true),error=>error.uncertain);
  await assert.rejects(createAdminUserApi({request:async()=>Response.json({success:false,error:{code:'FORBIDDEN'}},{status:403})}).list(),error=>error.denied);
});
