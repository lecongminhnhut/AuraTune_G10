import React from 'react';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {ArtistIdentity,Discography,FeaturedPlaylists,FOLLOWING_CHANGED_EVENT,PopularSongs,initialsOf,watchFollowerCount} from './ArtistPage.jsx';
import {loadArtistSection,loadArtistStats} from '../../services/artistProfileService.js';

const artist={id:'7',name:'Sơn Tùng M-TP',imageUrl:null,biography:'Ca sĩ, nhạc sĩ.'};

test('missing artist image falls back to initials with the neutral label',()=>{
  assert.equal(initialsOf('Sơn Tùng M-TP'),'SM');
  assert.equal(initialsOf('Vũ.'),'VŨ');
  assert.equal(initialsOf('  '),'?');
  const html=renderToStaticMarkup(<ArtistIdentity artist={artist} />);
  assert.ok(html.includes('Ảnh nghệ sĩ chưa được cung cấp'));
  assert.ok(html.includes('>SM<'));
});

test('hero shows the follower count only when it is known',()=>{
  assert.equal(renderToStaticMarkup(<ArtistIdentity artist={artist} />).includes('người theo dõi'),false);
  const html=renderToStaticMarkup(<ArtistIdentity artist={artist} followerCount={12345} playControl={<button>Phát</button>} />);
  assert.ok(html.includes('12.345'));
  assert.ok(html.includes('người theo dõi'));
  assert.ok(html.includes('Phát'));
});

test('the identity count is visible before stats load and the latest stats take precedence', () => {
  const identity = { ...artist, followerCount: '9007199254740993' };
  assert.match(renderToStaticMarkup(<ArtistIdentity artist={identity} />), /9\.007\.199\.254\.740\.993/);
  const html = renderToStaticMarkup(<ArtistIdentity artist={identity} followerCount={12345} />);
  assert.match(html, /12\.345/);
  assert.doesNotMatch(html, /9\.007\.199/);
});

test('popular songs list plays, duration and highlights the current track',()=>{
  const state={status:'ready',items:[{id:'1',title:'Lạc trôi',plays:1234567,durationSeconds:233,coverUrl:null,album:{id:'2',title:'m-tp M-TP'}},{id:'5',title:'No data'}]};
  const html=renderToStaticMarkup(<PopularSongs state={state} currentId="1" />);
  assert.ok(html.includes('Phổ biến'));
  assert.ok(html.includes('1.234.567'));
  assert.ok(html.includes('3:53'));
  assert.ok(html.includes('Phát Lạc trôi'));
  assert.ok(html.includes('m-tp M-TP'));
  assert.ok(html.includes('—'));
  assert.ok(renderToStaticMarkup(<PopularSongs state={{status:'ready',items:[]}} />).includes('Chưa có bài hát công khai'));
  assert.ok(renderToStaticMarkup(<PopularSongs state={{status:'error',items:[]}} />).includes('Không tải được bài hát phổ biến'));
  assert.ok(renderToStaticMarkup(<PopularSongs state={{status:'loading',items:[]}} />).includes('Đang tải bài hát phổ biến'));
});

test('discography labels singles, links albums and has an empty state; empty playlists are hidden',()=>{
  const html=renderToStaticMarkup(<Discography state={{status:'ready',items:[{id:'2',title:'Sky Decade',releaseYear:2023,trackCount:9,coverUrl:'https://img.test/a.jpg'},{id:'3',title:'Chạy ngay đi',releaseYear:2018,trackCount:1}]}} />);
  assert.ok(html.includes('href="/album/2"'));
  assert.ok(html.includes('2023 · Album'));
  assert.ok(html.includes('2018 · Đĩa đơn'));
  assert.ok(html.includes('Lọc loại phát hành'));
  assert.ok(renderToStaticMarkup(<Discography state={{status:'ready',items:[]}} />).includes('Chưa có album hoặc đĩa đơn'));
  assert.equal(renderToStaticMarkup(<FeaturedPlaylists state={{status:'ready',items:[]}} />),'');
  assert.ok(renderToStaticMarkup(<FeaturedPlaylists state={{status:'ready',items:[{id:'p1',title:'Official'}]}} />).includes('href="/playlist/p1"'));
});

test('section details are validated and stats require a non-negative integer',async()=>{
  const response=(data,status=200)=>async()=>({ok:status===200,json:async()=>data});
  const songs=await loadArtistSection('1','songs',{fetchImpl:response({success:true,error:null,data:[
    {id:'1',title:'A',plays:10,durationSeconds:61,coverUrl:'javascript:alert(1)',album:{id:'x',title:'bad'}},
    {id:'2',title:'B',plays:-1,durationSeconds:1.5,coverUrl:'https://img.test/b.jpg',album:{id:'3',title:'Album'}},
  ]})});
  assert.deepEqual(songs,[
    {id:'1',title:'A',plays:10,durationSeconds:61,coverUrl:null,album:null},
    {id:'2',title:'B',plays:null,durationSeconds:null,coverUrl:'https://img.test/b.jpg',album:{id:'3',title:'Album'}},
  ]);
  const albums=await loadArtistSection('1','albums',{fetchImpl:response({success:true,error:null,data:[{id:'4',title:'LP',releaseYear:20,trackCount:3,coverUrl:null,extra:'x'}]})});
  assert.deepEqual(albums,[{id:'4',title:'LP',coverUrl:null,releaseYear:null,trackCount:3}]);
  assert.deepEqual(await loadArtistStats('1',{fetchImpl:response({success:true,error:null,data:{followerCount:3}})}),{followerCount:3});
  await assert.rejects(loadArtistStats('1',{fetchImpl:response({success:true,error:null,data:{followerCount:-1}})}));
  await assert.rejects(loadArtistStats('1',{fetchImpl:response({success:false,error:{code:'X'},data:null},500)}));
});

test('follower count reloads after a confirmed follow change and ignores stale or late responses',async()=>{
  const target=new EventTarget();const counts=[];const pending=[];
  const load=(id,{signal})=>new Promise((resolve,reject)=>{pending.push({id,signal,resolve});signal.addEventListener('abort',()=>reject(Object.assign(Error('aborted'),{name:'AbortError'})));});
  const stop=watchFollowerCount({artistId:'7',onCount:value=>counts.push(value),target,load});
  pending[0].resolve({followerCount:10});await new Promise(setImmediate);
  assert.deepEqual(counts,[10]);
  target.dispatchEvent(new Event(FOLLOWING_CHANGED_EVENT));
  target.dispatchEvent(new Event(FOLLOWING_CHANGED_EVENT));
  assert.equal(pending.length,3);assert.equal(pending[1].signal.aborted,true);
  pending[1].resolve({followerCount:99});pending[2].resolve({followerCount:11});await new Promise(setImmediate);
  assert.deepEqual(counts,[10,11]);
  stop();
  target.dispatchEvent(new Event(FOLLOWING_CHANGED_EVENT));
  assert.equal(pending.length,3);
});
