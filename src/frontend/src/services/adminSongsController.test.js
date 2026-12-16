import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdminSongsController} from './adminSongsController.js';
const song={id:'2',title:'Fixture',adminRestricted:false};
test('loading, confirmed restriction, pending duplicate protection and authoritative refresh',async()=>{
  let calls=0,writes=0,release;const gate=new Promise(resolve=>release=resolve);
  const controller=createAdminSongsController({getIdentity:()=> 'admin',api:{list:async()=>{calls++;return {songs:[song],hasMore:true};},moderate:async()=>{writes++;await gate;return {changed:true};}}});
  const load=controller.load();assert.equal(controller.getSnapshot().status,'loading');await load;controller.open(song);controller.reason('Fixture reason');
  const action=controller.submit();await controller.submit();assert.equal(writes,1);assert.equal(controller.getSnapshot().pending,true);release();await action;
  assert.equal(calls,2);assert.match(controller.getSnapshot().message,/Đã hạn chế/);
});
test('filter reset, empty/read-error retry, restore and definite action error remain distinct',async()=>{
  let fail=true,action;
  const controller=createAdminSongsController({getIdentity:()=> 'admin',api:{list:async()=>{if(fail)throw Error();return {songs:[],hasMore:false};},moderate:async(_id,value)=>{action=value;throw Error('failure');}}});
  await controller.load();assert.equal(controller.getSnapshot().status,'error');fail=false;await controller.page(2);await controller.filters({restricted:'true'});assert.equal(controller.getSnapshot().query.page,1);assert.equal(controller.getSnapshot().songs.length,0);
  await controller.restore({...song,adminRestricted:true});assert.equal(action,'restore');assert.match(controller.getSnapshot().error,/thất bại/);
});
test('stale loads, replaced sessions and forbidden responses cannot disclose private moderation data',async()=>{
  let identity='admin',release,calls=0;const gate=new Promise(resolve=>release=resolve);
  const controller=createAdminSongsController({getIdentity:()=>identity,api:{list:async()=>++calls===1?gate:{songs:[],hasMore:false}}});
  const first=controller.load();await controller.filters({q:'new'});release({songs:[song],hasMore:false});await first;assert.deepEqual(controller.getSnapshot().songs,[]);
  identity='other';await controller.load();assert.equal(controller.getSnapshot().status,'denied');assert.equal(controller.getSnapshot().query.q,'');
  const denied=createAdminSongsController({getIdentity:()=> 'admin',api:{list:async()=>{throw {denied:true};}}});await denied.load();assert.equal(denied.getSnapshot().status,'denied');
});
test('uncertain mutations clear private rows and require explicit reload',async()=>{
  let loads=0;
  const controller=createAdminSongsController({getIdentity:()=> 'admin',api:{list:async()=>{loads++;return {songs:[song],hasMore:false};},moderate:async()=>{throw {uncertain:true};}}});
  await controller.load();controller.open(song);await controller.submit();assert.equal(controller.getSnapshot().status,'error');assert.deepEqual(controller.getSnapshot().songs,[]);assert.equal(controller.getSnapshot().dialog,null);assert.equal(loads,1);await controller.load();assert.equal(loads,2);
});
