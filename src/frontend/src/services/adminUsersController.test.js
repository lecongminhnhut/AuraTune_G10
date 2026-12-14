import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdminUsersController} from './adminUsersController.js';
const user={user_id:'account',display_name:'Fixture',role:'user',is_banned:false};
const result={users:[user],hasMore:true};
test('loading, successful mutation, duplicate submission protection and authoritative refresh',async()=>{
  let loads=0,writes=0,release;const pending=new Promise(resolve=>release=resolve);
  const controller=createAdminUsersController({getIdentity:()=> 'a',api:{list:async()=>{loads++;return result;},setBan:async()=>{writes++;await pending;return {changed:true};}}});
  const load=controller.load();assert.equal(controller.getSnapshot().status,'loading');await load;
  controller.open(user);controller.reason('Fixture reason');const submit=controller.submit();await controller.submit();
  assert.equal(controller.getSnapshot().pending,true);assert.equal(writes,1);release();await submit;
  assert.equal(loads,2);assert.equal(controller.getSnapshot().status,'ready');assert.match(controller.getSnapshot().message,/Đã khóa/);
});
test('filters reset page; empty, read error, retry and definite mutation error remain distinct',async()=>{
  let fail=true;const controller=createAdminUsersController({getIdentity:()=> 'a',api:{list:async()=>{if(fail)throw Error('offline');return {users:[],hasMore:false};},setBan:async()=>{throw Error('failed');}}});
  await controller.load();assert.equal(controller.getSnapshot().status,'error');fail=false;await controller.page(3);await controller.filters({role:'user'});
  assert.equal(controller.getSnapshot().query.page,1);assert.deepEqual(controller.getSnapshot().users,[]);
  controller.open(user);await controller.submit();assert.equal(controller.getSnapshot().pending,false);assert.match(controller.getSnapshot().error,/thất bại/);
});
test('old query results and account-switch responses cannot overwrite current private state',async()=>{
  let identity='a',release;const delayed=new Promise(resolve=>release=resolve);let calls=0;
  const controller=createAdminUsersController({getIdentity:()=>identity,api:{list:async()=>{calls++;return calls===1?delayed:{users:[],hasMore:false};}}});
  const first=controller.load();await controller.filters({q:'new'});release(result);await first;assert.deepEqual(controller.getSnapshot().users,[]);
  identity='b';await controller.load();assert.equal(controller.getSnapshot().status,'denied');assert.deepEqual(controller.getSnapshot().users,[]);
});
test('uncertain mutation clears success, requires explicit reload; unauthorized mutation clears private state',async()=>{
  let denied=false;const controller=createAdminUsersController({getIdentity:()=> 'a',api:{list:async()=>result,setBan:async()=>{throw {uncertain:!denied,denied};}}});
  await controller.load();controller.open(user);await controller.submit();assert.equal(controller.getSnapshot().status,'error');assert.equal(controller.getSnapshot().dialog,null);assert.equal(controller.getSnapshot().message,'');
  await controller.load();denied=true;controller.open(user);await controller.submit();assert.equal(controller.getSnapshot().status,'denied');assert.deepEqual(controller.getSnapshot().users,[]);
});
