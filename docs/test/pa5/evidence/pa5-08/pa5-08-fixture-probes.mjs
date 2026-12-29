// PA5-08 supplemental component probes. Run from the checked-out repository root.
// Every database transport is injected; no Supabase, Cloudinary or HTTP access.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const load = path => import(pathToFileURL(resolve(process.cwd(),path)).href);
const {createAdminUserRepository}=await load('src/backend/repositories/adminUserRepository.js');
const {createAdminSongRepository}=await load('src/backend/repositories/adminSongRepository.js');
const {createAdminStatsRepository}=await load('src/backend/repositories/adminStatsRepository.js');
const {createFollowArtistRepository}=await load('src/backend/repositories/followArtistRepository.js');
const {createArtistTrackService}=await load('src/backend/services/artistTrackService.js');
const {parseByteRange}=await load('src/backend/utils/httpRange.js');
const actor={userId:'fixture-admin',sessionId:'fixture-session',device:'fixture-browser'};
const principal={p_user_id:actor.userId,p_session_id:actor.sessionId,p_device:actor.device};
const inject=(fn)=>({getClient:async()=>({rpc:fn})});

test('110-001 user directory passes actor, filters and paging to the expected RPC',async()=>{
 const out={users:[],page:2}; const repo=createAdminUserRepository(inject(async(name,args)=>{
  assert.equal(name,'admin_user_list');assert.deepEqual(args,{...principal,p_q:'fixture',p_role:'user',p_banned:false,p_page:2});return {data:out};
 })); assert.deepEqual(await repo.list(actor,{q:'fixture',role:'user',banned:false,page:2}),out);
});
test('110-002/003 ban and unban delegate target and state without inventing success',async()=>{
 const seen=[];const repo=createAdminUserRepository(inject(async(name,args)=>{assert.equal(name,'admin_user_set_ban');seen.push(args);return {data:{changed:true}};}));
 await repo.setBan(actor,'fixture-target',true,'fixture reason');await repo.setBan(actor,'fixture-target',false,null);
 assert.deepEqual(seen,[{...principal,p_target:'fixture-target',p_banned:true,p_reason:'fixture reason'},{...principal,p_target:'fixture-target',p_banned:false,p_reason:null}]);
});
test('Admin user RPC failures map to safe errors, not result data',async()=>{
 for(const [code,status] of [['P0401',401],['P0403',403],['P0404',404],['P0405',403],['22023',400],['XX000',500]]){
  const repo=createAdminUserRepository(inject(async()=>({error:{code,message:'fixture private diagnostic'}})));
  await assert.rejects(repo.list(actor,{q:'',role:null,banned:null,page:1}),e=>e.status===status&&!e.message.includes('fixture private diagnostic'));
 }
});
test('110-005 explicit moderation actions preserve actor, target and reason',async()=>{
 const calls=[];const repo=createAdminSongRepository(inject(async(name,args)=>{assert.equal(name,'admin_song_moderate');calls.push(args);return {data:{changed:true,adminRestricted:args.p_action==='restrict'}};}));
 assert.equal((await repo.moderate(actor,'42','restrict','fixture reason')).adminRestricted,true);
 assert.equal((await repo.moderate(actor,'42','restore')).adminRestricted,false);
 assert.deepEqual(calls,[{...principal,p_song_id:'42',p_action:'restrict',p_reason:'fixture reason'},{...principal,p_song_id:'42',p_action:'restore',p_reason:null}]);
});
test('110-005 rejected or missing target does not masquerade as successful moderation',async()=>{
 for(const [code,status] of [['P0405',403],['P0404',404],['XX000',500]]){
  const repo=createAdminSongRepository(inject(async()=>({error:{code,message:'fixture diagnostic'}})));
  await assert.rejects(repo.moderate(actor,'42','delete'),e=>e.status===status&&!e.message.includes('fixture diagnostic'));
 }
});
test('110-007 trusted zero and unavailable metric remain distinct',async()=>{
 const available={status:'available',value:'0',calculatedAt:'2026-12-28T00:00:00Z'}, unavailable={status:'unavailable',value:null,calculatedAt:null};
 const result={metrics:{users:available,artists:available,tracks:unavailable,plays:available}};
 const repo=createAdminStatsRepository(inject(async(name,args)=>{assert.equal(name,'admin_platform_stats');assert.deepEqual(args,principal);return {data:result};}));
 assert.deepEqual(await repo.read(actor),result);
});
test('110-007 all metrics unavailable or RPC denial fails closed',async()=>{
 const missing={status:'unavailable',value:null,calculatedAt:null};
 const repo=createAdminStatsRepository(inject(async()=>({data:{metrics:{users:missing,tracks:missing}}})));
 await assert.rejects(repo.read(actor),e=>e.status===500);
 const denied=createAdminStatsRepository(inject(async()=>({error:{code:'P0405',message:'fixture diagnostic'}})));
 await assert.rejects(denied.read(actor),e=>e.status===403&&!e.message.includes('fixture diagnostic'));
});
test('090-002/003 follow RPC dispatch preserves initiating account and target',async()=>{
 const calls=[];const repo=createFollowArtistRepository(inject(async(name,args)=>{calls.push({name,args});return {data:{complete:true,artists:[]}};}));
 await repo.list(actor,null);await repo.set(actor,'123',true);await repo.set(actor,'123',false);
 assert.deepEqual(calls,[{name:'artist_follow_list',args:{...principal,p_artist_id:null}},{name:'artist_follow_set',args:{...principal,p_artist_id:'123',p_follow:true}},{name:'artist_follow_set',args:{...principal,p_artist_id:'123',p_follow:false}}]);
});
test('090-002 denied follow and storage errors remain errors',async()=>{
 for(const [code,status] of [['P0401',401],['P0403',403],['P0404',404],['P0405',403],['XX000',500]]){
  const repo=createFollowArtistRepository(inject(async()=>({error:{code,message:'fixture diagnostic'}})));
  await assert.rejects(repo.set(actor,'123',true),e=>e.status===status&&!e.message.includes('fixture diagnostic'));
 }
});
test('090-006/007/008 Studio service delegates actor and requested action unchanged',async()=>{
 const calls=[];const fixture={updateMetadata:(...args)=>calls.push(['metadata',...args]),lifecycle:(...args)=>calls.push(['lifecycle',...args])};
 const svc=createArtistTrackService(fixture);const patch={title:'new'};
 svc.updateMetadata(actor,'42',patch);svc.lifecycle(actor,'42','visibility','hidden');svc.lifecycle(actor,'42','delete',null);
 assert.deepEqual(calls,[['metadata',actor,'42',patch],['lifecycle',actor,'42','visibility','hidden'],['lifecycle',actor,'42','delete',null]]);
});
test('090-005 byte-range parser supports bounded, open-ended and suffix ranges',()=>{
 for(const [header,expected] of [['bytes=0-15',{start:0,end:15}],['bytes=20-',{start:20,end:63}],['bytes=-10',{start:54,end:63}],['bytes=60-999',{start:60,end:63}]]) assert.deepEqual(parseByteRange(header,64),expected);
});
test('090-005 byte-range parser distinguishes unsatisfiable and unsupported syntax',()=>{
 for(const v of ['bytes=64-','bytes=-0'])assert.equal(parseByteRange(v,64),'unsatisfiable');
 for(const v of ['bytes=2-1','bytes=0-1,4-5','invalid',undefined])assert.equal(parseByteRange(v,64),null);
});
