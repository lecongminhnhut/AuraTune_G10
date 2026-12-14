import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {StudioReadView} from './StudioPage.jsx';
test('own restricted catalog displays escaped reason and does not fabricate an absent legacy reason',()=>{
  const ready=data=>({status:'ready',data});
  const state={identity:ready({id:'7',name:'Owner',profileVisibility:'public'}),stats:ready(null),catalog:ready({tracks:[{id:'2',title:'Own song',album:null,durationSeconds:120,totalPlays:'42',adminRestricted:true,moderationReason:'<fixture reason>'},{id:'3',title:'Legacy restriction',album:null,durationSeconds:null,totalPlays:null,adminRestricted:true}]})};
  const html=renderToStaticMarkup(<StudioReadView state={state} onRetry={()=>{}}/>);assert.match(html,/&lt;fixture reason&gt;/);assert.match(html,/Chưa có lý do được ghi nhận/);assert.doesNotMatch(html,/<fixture reason>/);
});
