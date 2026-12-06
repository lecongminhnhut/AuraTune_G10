import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {validateMp3Audio} from '../utils/mp3Validation.js';
const binary=process.env.FFMPEG_PATH || 'ffmpeg';
const available=spawnSync(binary,['-version'],{stdio:'ignore'}).status===0;
function audio(args,format='mp3') {
 const p=spawnSync(binary,['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=440:duration=0.35',...args,'-f',format,'pipe:1'],{maxBuffer:1024*1024});
 assert.equal(p.status,0,p.stderr?.toString());return p.stdout;
}
test('real synthetic CBR, VBR, mono, stereo, MPEG 2 and ID3 decode', {skip:!available},async()=>{
 for(const args of [['-ac','1','-b:a','128k'],['-ac','2','-q:a','4'],['-ar','22050','-ac','1','-b:a','64k'],['-metadata','title=Synthetic','-id3v2_version','3','-b:a','128k']]) {
  const data=audio(args); assert.equal((await validateMp3Audio(data)).status,'decoded');
 }
});
test('reject non-MP3, empty, truncated and corrupt audio regardless of labels',{skip:!available},async()=>{
 const mp3=audio(['-b:a','128k']);const bad=Buffer.from(mp3);bad.fill(0xff,Math.floor(bad.length/2));
 for(const b of [Buffer.alloc(0),Buffer.from('plain text'),audio([],'wav'),audio([],'flac'),mp3.subarray(0,30),bad]) await assert.rejects(validateMp3Audio(b));
});
test('decoder absence, failure, timeout and cancellation fail closed',async()=>{
 const valid=available?audio(['-b:a','128k']):Buffer.from([0xff,0xfb,0x90,0]);
 await assert.rejects(validateMp3Audio(valid,{ffmpegPath:'/definitely/missing/ffmpeg'}));
 const ac=new AbortController();ac.abort();await assert.rejects(validateMp3Audio(valid,{signal:ac.signal}));
 await assert.rejects(validateMp3Audio(valid,{timeoutMs:1}));
});
test('concurrent validation is bounded and releases slots', {skip:!available},async()=>{
 const data=audio(['-b:a','128k']);
 const results=await Promise.allSettled([validateMp3Audio(data),validateMp3Audio(data),validateMp3Audio(data)]);
 assert.equal(results.filter(result=>result.status==='fulfilled').length,2);
 assert.match(results.find(result=>result.status==='rejected').reason.message,/busy/);
 assert.equal((await validateMp3Audio(data)).status,'decoded');
});
