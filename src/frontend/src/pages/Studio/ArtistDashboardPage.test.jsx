import React from 'react';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {DashboardView} from './ArtistDashboardPage.jsx';
import {createArtistDashboardApi,parseDashboard} from '../../services/artistDashboardService.js';

const days7=Array.from({length:7},(_,index)=>({date:`2026-12-${String(14+index).padStart(2,'0')}`,plays:index}));
const payload=(overrides={})=>({
  artist:{id:'7',name:'Second Artist',imageUrl:null,profileVisibility:'public'},
  window:{days:7,from:'2026-12-14',to:'2026-12-20',timeZone:'Asia/Ho_Chi_Minh'},
  history:{available:true,complete:true},
  totals:{tracks:2,publicTracks:1,totalPlays:1200,followers:15,windowPlays:21,windowListeners:4},
  songs:[{id:'1',title:'Hit',coverUrl:null,durationSeconds:200,totalPlays:1000,windowPlays:20,status:'public'},{id:'2',title:'Draft',coverUrl:null,durationSeconds:null,totalPlays:200,windowPlays:1,status:'hidden'}],
  daily:days7,...overrides,
});

test('dashboard shows totals, daily chart, songs by plays and Studio quick links',()=>{
  const html=renderToStaticMarkup(<DashboardView data={parseDashboard(payload(),7)} days={7} onDays={()=>{}} uploadEnabled />);
  for(const text of ['Second Artist','1.200','Người theo dõi','Lượt nghe 7 ngày qua','4 người nghe còn lưu lịch sử','1 đang công khai','Lượt nghe theo ngày','Hit','Đang ẩn','3:20','Tải bài hát mới','Quản lý &amp; chỉnh sửa bài hát','href="/studio"','href="/artist/7"','20/12: 6 lượt nghe'])
    assert.ok(html.includes(text),text);
  assert.ok(html.indexOf('Hit')<html.indexOf('Draft'));
  assert.ok(html.includes('aria-pressed="true"'));
  assert.equal(renderToStaticMarkup(<DashboardView data={parseDashboard(payload(),7)} days={7} onDays={()=>{}} />).includes('Tải bài hát mới'),false);
});

test('missing history, hidden profile and empty catalog have explicit states',()=>{
  const data=parseDashboard(payload({history:{available:false,complete:false},daily:null,songs:[],totals:{tracks:0,publicTracks:0,totalPlays:0,followers:null,windowPlays:null,windowListeners:null},artist:{id:'7',name:'A',imageUrl:null,profileVisibility:'hidden'}}),7);
  const html=renderToStaticMarkup(<DashboardView data={data} days={7} onDays={()=>{}} />);
  assert.ok(html.includes('Chưa có dữ liệu lượt nghe'));
  assert.ok(html.includes('Hồ sơ của bạn chưa công khai'));
  assert.ok(html.includes('Chưa có bài hát'));
});

test('dashboard client maps auth failures and rejects malformed or foreign-window data',async()=>{
  const respond=(status,body)=>async()=>({status,ok:status===200,json:async()=>body});
  const api=status=>createArtistDashboardApi({request:respond(status,{success:false,data:null,error:{code:'X'}})});
  await assert.rejects(api(401).read(7),error=>error.kind==='auth');
  await assert.rejects(api(403).read(7),error=>error.kind==='denied');
  await assert.rejects(api(500).read(7),error=>error.kind==='unavailable');
  let requested=null;
  const ok=createArtistDashboardApi({request:async(path)=>{requested=path;return {status:200,ok:true,json:async()=>({success:true,error:null,data:payload()})};}});
  assert.equal((await ok.read(7)).totals.followers,15);
  assert.equal(requested,'/studio/me/dashboard?days=7');
  await assert.rejects(ok.read(30),error=>error.kind==='unavailable');
  await assert.rejects(ok.read(14));
  assert.throws(()=>parseDashboard(payload({songs:[{id:'1',title:'x',totalPlays:-1,windowPlays:0,durationSeconds:null,status:'public'}]}),7));
  assert.throws(()=>parseDashboard(payload({daily:days7.slice(1)}),7));
});
