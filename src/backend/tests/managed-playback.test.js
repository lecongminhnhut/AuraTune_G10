import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import express from 'express';
import {createSongRouter} from '../routes/songRoutes.js';
import {normalizeSong} from '../repositories/songRepository.js';

test('managed eligibility preserves unowned legacy and requires public active unrestricted track',()=>{
 const row={song_id:1,management_artist_id:7,artist_preference:'active',manager_public:true};
 assert.equal(normalizeSong(row).is_active,true);
 for(const change of [{manager_public:false},{artist_preference:'hidden'},{admin_restricted:true},{deleted_at:'2026-01-01'}])assert.equal(normalizeSong({...row,...change}).is_active,false);
 assert.equal(normalizeSong({song_id:2,management_artist_id:null,artist_preference:'hidden'}).is_active,true);
});
test('managed playback serves injected bytes and rejects new requests after hiding',async()=>{
 let active=true;let opens=0;const bytes=Buffer.from('synthetic-audio');
 const lookup=async()=>({song_id:'1',managed:true,is_active:active,audio_url:'https://not-used.invalid/private'});
 const managedMedia={async open(id){assert.equal(id,'1');opens++;return {type:'fixture',size:bytes.length,contentType:'audio/mpeg',createReadStream:({start,end})=>Readable.from([bytes.subarray(start,end+1)])};}};
 const app=express();app.use('/songs',createSongRouter({lookup,managedMedia}));const server=await new Promise(resolve=>{const s=app.listen(0,()=>resolve(s));});
 try {const url=`http://127.0.0.1:${server.address().port}/songs/1/stream`;let r=await fetch(url,{headers:{Range:'bytes=1-4'},redirect:'manual'});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),`bytes 1-4/${bytes.length}`);assert.equal(await r.text(),'ynth');assert.equal(r.headers.get('location'),null);assert.equal(r.headers.get('cache-control'),'private, no-store');r=await fetch(url,{headers:{Range:'bytes=999-'}});assert.equal(r.status,416);active=false;r=await fetch(url);assert.equal(r.status,410);assert.equal(opens,2);}finally{await new Promise(resolve=>server.close(resolve));}
});
test('provider adapter restricts destination and never redirects clients',async()=>{
 const {createManagedMediaAdapter}=await import('../services/managedMediaAdapter.js');
 const calls=[];const content=Buffer.from('abcde');
 const fakeCloud={config:()=>({cloud_name:'demo'}),url:()=> 'https://res.cloudinary.com/demo/video/authenticated/s--abc--/x.mp3'};
 const fetchImpl=async(url,options)=>{calls.push({url:String(url),options});return options.method==='HEAD'?new Response(null,{status:200,headers:{'content-length':'5'}}):new Response(content.subarray(1,4),{status:206,headers:{'content-range':'bytes 1-3/5'}});};
 const adapter=createManagedMediaAdapter({resolveObject:async()=> 'folder/id',fetchImpl,cloudinary:fakeCloud});const src=await adapter.open('1');const chunks=[];for await(const chunk of src.createReadStream({start:1,end:3}))chunks.push(chunk);assert.equal(Buffer.concat(chunks).toString(),'bcd');assert.equal(calls[1].options.redirect,'error');
 const bad=createManagedMediaAdapter({resolveObject:async()=> 'folder/id',fetchImpl,cloudinary:{...fakeCloud,url:()=> 'https://evil.test/demo/video/authenticated/x'}});await assert.rejects(bad.open('1'));
});
test('an open response can finish after hide while a new request is denied',async()=>{
 let active=true;let release;const gate=new Promise(resolve=>{release=resolve});
 const lookup=async()=>({song_id:'1',managed:true,is_active:active});
 const managedMedia={async open(){return {type:'fixture',size:6,contentType:'audio/mpeg',createReadStream:()=>Readable.from((async function*(){yield Buffer.from('abc');await gate;yield Buffer.from('def');})())};}};
 const app=express();app.use('/songs',createSongRouter({lookup,managedMedia}));const server=await new Promise(resolve=>{const s=app.listen(0,()=>resolve(s));});
 try{const url=`http://127.0.0.1:${server.address().port}/songs/1/stream`;const response=await fetch(url);const reader=response.body.getReader();const first=await reader.read();assert.equal(Buffer.from(first.value).toString(),'abc');active=false;assert.equal((await fetch(url)).status,410);release();const next=await reader.read();assert.equal(Buffer.from(next.value).toString(),'def');}finally{release();await new Promise(resolve=>server.close(resolve));}
});

// Test the actual HTTP Content-Length boundary, not just adapter iterator failure.
async function managedHttpEofFixture(extra) {
 const {createManagedMediaAdapter}=await import('../services/managedMediaAdapter.js');
 let completeUpstream;
 const payload=new ReadableStream({
   start(controller) {
     controller.enqueue(Buffer.from('bcd'));
     completeUpstream=()=>{
       if(extra)controller.enqueue(Buffer.from('e'));
       controller.close();
     };
   },
 });
 const adapter=createManagedMediaAdapter({
   resolveObject:async()=> 'fixture/track',
   cloudinary:{config:()=>({cloud_name:'fixture'}),url:()=> 'https://res.cloudinary.com/fixture/video/authenticated/s--fixture--/track.mp3'},
   fetchImpl:async(_url,options)=>options.method==='HEAD'
     ? new Response(null,{headers:{'content-length':'5'}})
     : new Response(payload,{status:206,headers:{'content-range':'bytes 1-3/5'}}),
 });
 const app=express();
 app.use('/songs',createSongRouter({lookup:async()=>({song_id:'1',managed:true,is_active:true}),managedMedia:adapter}));
 const server=app.listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 try {
   const response=await fetch(`http://127.0.0.1:${server.address().port}/songs/1/stream`,{
     headers:{Range:'bytes=1-3'},signal:AbortSignal.timeout(5000),
   });
   assert.equal(response.status,206);
   assert.equal(response.headers.get('content-length'),'3');
   assert.equal(response.headers.get('content-range'),'bytes 1-3/5');
   const reader=response.body.getReader();
   const first=await reader.read();
   // The upstream sends the late byte/EOF only after the client receives data.
   // Before the fix the client can already have read all 3 bytes successfully.
   completeUpstream();
   completeUpstream=null;
   assert.equal(first.done,false);
   assert.equal(Buffer.from(first.value).toString(),'bc');
   if(extra) {
     await assert.rejects(reader.read(),error=>error.name==='TypeError');
   } else {
     const rest=[];
     for(let next=await reader.read();!next.done;next=await reader.read())rest.push(Buffer.from(next.value));
     assert.equal(Buffer.concat([Buffer.from(first.value),...rest]).toString(),'bcd');
   }
 } finally {
   // Force cleanup even when the pre-fix negative control fails.
   if(completeUpstream){try{completeUpstream();}catch{/* source already closed */}}
   server.closeAllConnections();
   await new Promise(resolve=>server.close(resolve));
 }
}
test('managed HTTP route cannot complete a 206 when upstream sends a delayed extra byte',()=>managedHttpEofFixture(true));
test('managed HTTP route completes exact 206 only after upstream EOF',()=>managedHttpEofFixture(false));
