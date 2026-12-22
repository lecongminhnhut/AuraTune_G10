import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEngine} from './useAudioPlayer.js';
import {savePlayerSnapshot, saveReloadIntent, takeReloadIntent} from '../utils/playerStorage.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(t,verifyStart,{repeatMode='off'}={}) {
  const originalAudio=globalThis.Audio,originalWindow=globalThis.window;
  let plays=0,status='',error=null;
  globalThis.Audio = class extends EventTarget {
    paused = true;
    error = null;
    readyState = 2;
    currentTime = 0;
    src = '';
    get currentSrc() { return this.src; }
    play() {
      plays++;
      this.paused = false;
      return Promise.resolve();
    }
    pause() { this.paused = true; }
  };
  globalThis.window={location:{href:'http://fixture.invalid/'}};
  t.after(()=>{if(originalAudio===undefined)delete globalThis.Audio;else globalThis.Audio=originalAudio;if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;});
  const tracks=[{id:'2',title:'Restricted candidate'},{id:'100',title:'Next eligible'}];
  const refs={stateRef:{current:{track:{id:''},queue:tracks,pinnedNextIds:[],currentOccurrenceId:null,elapsed:0,playKey:0,generation:0,queueRevision:0,isPlaying:false,repeatMode,shuffle:false}},optionsRef:{current:{isPlayable:()=>true}},durationRef:{current:120},listenRef:{current:{}},loadedKeyRef:{current:null},loadedTrackRef:{current:null},pendingSeekRef:{current:null},ignorePauseUntilRef:{current:0}};
  const engine=createEngine({refs,verifyStart,setState:()=>{},setStatus:value=>{status=typeof value==='function'?value(status):value;},setError:value=>error=value,setListen:()=>{},setMediaDuration:()=>{}});
  return {engine,refs,tracks,plays:()=>plays,status:()=>status,error:()=>error};
}
test('reload resumes once at the media position, but a paused tab or normal navigation stays silent', async t => {
  const {engine, refs, tracks, plays} = fixture(t, async () => true)
  const data = new Map()
  window.localStorage = window.sessionStorage = {
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key),
  }
  let type = 'navigate'
  window.performance = {getEntriesByType: () => [{type}]}
  tracks[0].duration = '2:00'
  refs.optionsRef.current.findTrack = id => tracks.find(track => track.id === id)
  const saved = {...refs.stateRef.current, track: tracks[0], elapsed: 31.75, isPlaying: true}
  savePlayerSnapshot(window.localStorage, saved)
  saveReloadIntent(saved, engine.audio)
  assert.equal(takeReloadIntent(), null)
  type = 'reload'
  saveReloadIntent({...saved, isPlaying: false}, engine.audio)
  assert.equal(takeReloadIntent(), null)
  saveReloadIntent(saved, engine.audio)
  engine.actions.setCatalog(tracks, takeReloadIntent())
  await settle()
  engine.audio.duration = 120
  engine.handlers.loadedmetadata()
  assert.equal(engine.audio.currentTime, 31.75)
  assert.equal(plays(), 1)
  assert.equal(takeReloadIntent(), null)
})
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
test('resume re-checks eligibility, then reuses the buffered audio; retry checks again', async t => {
  let checks = 0
  const {engine, tracks, plays} = fixture(t, async () => { checks++; return true })
  engine.actions.playTrack(tracks[0], {queue: tracks})
  await settle()
  const src = engine.audio.src
  engine.audio.currentTime = 12.75
  engine.actions.togglePlayback()
  assert.equal(engine.audio.paused, true)
  engine.actions.togglePlayback()
  assert.equal(checks, 2)
  await settle()
  assert.equal(plays(), 2)
  assert.equal(engine.audio.src, src)
  assert.equal(engine.audio.currentTime, 12.75)
  engine.actions.retry()
  await settle()
  assert.equal(checks, 3)
})

test('resume after the song was restricted in another session does not play the cached buffer', async t => {
  let restricted = false
  const f = fixture(t, async track => !(restricted && track.id === '2'))
  f.engine.actions.playTrack(f.tracks[0], {queue: [f.tracks[0]]})
  await settle()
  assert.equal(f.plays(), 1)
  f.engine.actions.togglePlayback()
  restricted = true
  f.engine.actions.togglePlayback()
  await settle()
  assert.equal(f.plays(), 1)
  assert.equal(f.engine.audio.paused, true)
  assert.equal(f.refs.stateRef.current.isPlaying, false)
  assert.match(f.error(), /không khả dụng/)
})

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

test('Agent playback restores only the previous track after the requested track is denied', async t => {
  for (const canRestore of [true, false]) {
    await t.test(canRestore ? 'previous track still playable' : 'previous track also denied', async t => {
      const previous = { id: '1', title: 'Previous track' };
      const other = { id: '2', title: 'Playable substitute' };
      const requested = { id: '3', title: 'Requested track' };
      const queue = [previous, other, requested];
      const verified = [];
      let previousAllowed = true;
      const f = fixture(t, async track => {
        verified.push(track.id);
        return track.id === other.id || (track.id === previous.id && previousAllowed);
      });

      f.engine.actions.playTrack(previous, { queue });
      await settle();
      assert.equal(f.plays(), 1);
      const before = f.engine.actions.readAgentPlayer();
      const originalQueue = f.refs.stateRef.current.queue;
      previousAllowed = canRestore;

      const result = await f.engine.actions.controlAgentPlayback({
        expectedGeneration: before.generation,
        action: 'play',
        occurrenceId: before.upcoming[1].occurrenceId,
      });

      assert.equal(result.failed, true);
      assert.equal(result.targetId, requested.id);
      assert.deepEqual(verified, [previous.id, requested.id, previous.id]);
      assert.deepEqual(f.refs.stateRef.current.queue, originalQueue);
      assert.equal(result.after.occurrenceId, before.occurrenceId);
      assert.equal(f.plays(), canRestore ? 2 : 1);
      assert.equal(f.engine.audio.paused, !canRestore);
      assert.equal(f.refs.stateRef.current.isPlaying, canRestore);
      if (!canRestore) {
        assert.equal(f.status(), 'error');
        assert.match(f.error(), /không khả dụng/);
      }
    });
  }
});

async function pausedThenResumedWithPendingCheck(t) {
  let gate = null
  const f = fixture(t, () => gate ? new Promise(resolve => gate.push(resolve)) : Promise.resolve(true))
  f.engine.actions.playTrack(f.tracks[0], {queue: f.tracks})
  await settle()
  assert.equal(f.plays(), 1)
  f.engine.actions.togglePlayback()
  gate = []
  f.engine.actions.togglePlayback()
  assert.equal(gate.length, 1)
  return {...f, gate}
}

test('a seek while a resume is still being verified cannot play before a fresh result', async t => {
  const f = await pausedThenResumedWithPendingCheck(t)
  f.engine.actions.seek(30)
  assert.equal(f.plays(), 1)
  assert.equal(f.gate.length, 2)
  f.gate[0](true)
  await settle()
  assert.equal(f.plays(), 1)
  f.gate[1](false)
  await settle()
  assert.equal(f.plays(), 1)
  assert.equal(f.engine.audio.paused, true)
})

test('after a seek during verification, an allowed result plays from the sought position', async t => {
  const f = await pausedThenResumedWithPendingCheck(t)
  f.engine.actions.seek(30)
  f.gate[1](true)
  await settle()
  assert.equal(f.plays(), 2)
  assert.equal(f.engine.audio.currentTime, 30)
  f.engine.actions.seek(45)
  assert.equal(f.gate.length, 2)
  assert.equal(f.engine.audio.currentTime, 45)
})
