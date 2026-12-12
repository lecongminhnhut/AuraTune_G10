import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createArtistRouter} from '../routes/artistRoutes.js';
import {createArtistRepository} from '../repositories/artistRepository.js';
test('profile section routes return real repository results and isolate source errors',async()=>{
 const client={from(){return {select(){return this;},eq(){return this;},async maybeSingle(){return {data:{id:'7',name:'Artist',image_url:null,biography:null},error:null};}};},async rpc(_name,args){return args.p_section==='albums'?{error:{code:'XX000'}}:{data:args.p_section==='playlists'?[{id:'official-1',title:'Official',private:'secret'}]:[],error:null};}};
 const app=express();app.use('/artists',createArtistRouter(createArtistRepository({getClient:async()=>client})));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try {const base=`http://127.0.0.1:${server.address().port}/artists/7`;let r=await fetch(base+'/songs');assert.deepEqual((await r.json()).data,[]);r=await fetch(base+'/albums');assert.equal(r.status,500);r=await fetch(base+'/playlists');assert.deepEqual((await r.json()).data,[{id:'official-1',title:'Official'}]);assert.equal((await fetch(base+'/songs?limit=2')).status,400);}finally{await new Promise(resolve=>server.close(resolve));}
});
