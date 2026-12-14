import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {AdminSongsView} from './AdminSongsPanel.jsx';
const base={status:'ready',songs:[],query:{q:'',restricted:'',page:1},hasMore:false,pending:false,dialog:null,error:'',message:''};
const render=patch=>renderToStaticMarkup(<AdminSongsView state={{...base,...patch}} controller={{}}/>);
test('moderation distinguishes loading/empty/failure/denied and excludes terminal-delete controls',()=>{
  assert.match(render({status:'loading'}),/Đang tải/);assert.match(render({}),/Không tìm thấy/);assert.match(render({status:'error',error:'unavailable'}),/Thử lại/);assert.doesNotMatch(render({status:'denied'}),/Tìm bài hát/);assert.doesNotMatch(render({}),/>Xóa<|>Xóa vĩnh viễn<\/button>/);
});
test('rights are declared evidence, missing rights stay absent, and reason confirmation is escaped and pending-protected',()=>{
  const song={id:'2',title:'<unsafe>',artistPreference:'hidden',managementArtistId:'7',adminRestricted:false,uploadedAt:null,rights:null};
  const html=render({songs:[song],dialog:{song,reason:'Fixture reason'},pending:true});assert.match(html,/&lt;unsafe&gt;/);assert.match(html,/Chưa có khai báo/);assert.match(html,/role="dialog"/);assert.match(html,/Đang lưu/);assert.match(html,/disabled/);
  assert.match(render({songs:[{...song,rights:{type:'licensed',permission:'Fixture license'}}]}),/chưa xác minh quyền độc lập/);
});
