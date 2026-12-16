import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEngine} from './useAudioPlayer.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(t,verifyStart,{repeatMode='off'}={}) {
  const originalAudio=globalThis.Audio,originalWindow=globalThis.window;
  let plays=0,status='',error=null;
  globalThis.Audio=class {paused=true;error=null;readyState=2;currentTime=0;src='';play(){plays++;this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
  globalThis.window={location:{href:'http://fixture.invalid/'}};
  t.after(()=>{if(originalAudio===undefined)delete globalThis.Audio;else globalThis.Audio=originalAudio;if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;});
  const tracks=[{id:'2',title:'Restricted candidate'},{id:'100',title:'Next eligible'}];
  const refs={stateRef:{current:{track:{id:''},queue:tracks,pinnedNextIds:[],currentOccurrenceId:null,elapsed:0,playKey:0,generation:0,queueRevision:0,isPlaying:false,repeatMode,shuffle:false}},optionsRef:{current:{isPlayable:()=>true}},durationRef:{current:120},listenRef:{current:{}},loadedKeyRef:{current:null},loadedTrackRef:{current:null},pendingSeekRef:{current:null},ignorePauseUntilRef:{current:0}};
  const engine=createEngine({refs,verifyStart,setState:()=>{},setStatus:value=>{status=typeof value==='function'?value(status):value;},setError:value=>error=value,setListen:()=>{},setMediaDuration:()=>{}});
  return {engine,refs,tracks,plays:()=>plays,status:()=>status,error:()=>error};
}
test('real player engine allows ongoing playback but skips a newly restricted repeat despite cached audio',async t=>{
  let restricted=false;const checked=[];const f=fixture(t,async track=>{checked.push(track.id);return track.id!=='2'||!restricted;},{repeatMode:'one'});
  f.engine.actions.playTrack(f.tracks[0],{queue:f.tracks});await settle();assert.equal(f.plays(),1);
  restricted=true;assert.equal(f.refs.stateRef.current.isPlaying,true);assert.equal(f.plays(),1);
  f.engine.handlers.ended();await settle();assert.equal(f.refs.stateRef.current.track.id,'100');assert.equal(f.plays(),2);assert.deepEqual(checked,['2','2','100']);
});
test('real queue engine bounds unavailable skips and stops without playing denied cached entries',async t=>{
  let checks=0;const f=fixture(t,async()=>{checks++;return false;},{repeatMode:'all'});
  f.engine.actions.playTrack(f.tracks[0],{queue:f.tracks});await settle();assert.equal(f.plays(),0);assert.equal(checks,2);assert.equal(f.refs.stateRef.current.isPlaying,false);assert.equal(f.status(),'error');assert.match(f.error(),/không khả dụng/);
});
test('late eligibility responses cannot restart a paused or replaced playback intent',async t=>{
  let release;const gate=new Promise(resolve=>release=resolve);const f=fixture(t,()=>gate);
  f.engine.actions.playTrack(f.tracks[0],{queue:f.tracks});f.engine.actions.togglePlayback();release(true);await settle();assert.equal(f.plays(),0);assert.equal(f.refs.stateRef.current.isPlaying,false);
});
test('successful verification loads media within the original command generation',async t=>{
  let release;const gate=new Promise(resolve=>release=resolve);const f=fixture(t,()=>gate);
  f.engine.actions.playTrack(f.tracks[0],{queue:f.tracks});
  const generation=f.refs.stateRef.current.generation;
  release(true);await settle();
  assert.equal(f.plays(),1);assert.equal(f.refs.stateRef.current.generation,generation);
});
