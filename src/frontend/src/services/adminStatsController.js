import {adminStatsApi} from './adminStatsApi.js';
import {currentAuthIdentity} from './sessionApiClient.js';
export function createAdminStatsController({api=adminStatsApi,getIdentity=currentAuthIdentity}={}) {
  let state={status:'idle',metrics:null},disposed=false,sequence=0,abort;
  const origin=getIdentity(),listeners=new Set();
  const publish=patch=>{if(!disposed){state={...state,...patch};listeners.forEach(fn=>fn());}};
  const active=()=>!disposed&&origin===getIdentity();
  async function load() {
    if(!active())return publish({status:'denied',metrics:null});
    const request=++sequence;abort?.abort();abort=new AbortController();publish({status:'loading',metrics:null});
    try{const metrics=await api.read(abort.signal);if(!active())return publish({status:'denied',metrics:null});if(request===sequence)publish({status:'ready',metrics});}
    catch(error){if(!active())return publish({status:'denied',metrics:null});if(request!==sequence||error.name==='AbortError')return;publish({status:error.denied?'denied':'error',metrics:null});}
  }
  return {load,getSnapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},activate(){disposed=false;},dispose(){disposed=true;sequence++;abort?.abort();listeners.clear();}};
}
