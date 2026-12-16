import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdminStatsController} from './adminStatsController.js';
import {createAdminStatsApi} from './adminStatsApi.js';
test('latest generation wins, session replacement clears and errors clear stale values',async()=>{
 let identity='a',resolve,calls=0,fail=false;
 const c=createAdminStatsController({getIdentity:()=>identity,api:{read:async()=>{if(fail)throw Error();return ++calls===1?new Promise(r=>resolve=r):{users:'new'};}}});
 const first=c.load();await c.load();resolve({users:'old'});await first;assert.equal(c.getSnapshot().metrics.users,'new');
 fail=true;await c.load();assert.equal(c.getSnapshot().metrics,null);assert.equal(c.getSnapshot().status,'error');
 identity='b';await c.load();assert.equal(c.getSnapshot().status,'denied');
});
test('exact large counts survive API projection; unavailable and malformed values differ',async()=>{
 const available={status:'available',value:'9007199254740993',calculatedAt:'2026-12-14T00:00:00Z'},missing={status:'unavailable',value:null,calculatedAt:null};
 const payload={metrics:{users:available,artists:missing,tracks:missing,plays:available}};
 const api=createAdminStatsApi({request:async()=>({ok:true,json:async()=>({success:true,data:payload})})});
 assert.equal((await api.read()).users.value,'9007199254740993');assert.equal(new Intl.NumberFormat('en').format(BigInt((await api.read()).users.value)),'9,007,199,254,740,993');
 payload.metrics.users={...available,value:9007199254740993};await assert.rejects(api.read());
});
