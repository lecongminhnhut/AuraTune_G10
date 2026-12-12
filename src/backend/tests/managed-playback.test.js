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
