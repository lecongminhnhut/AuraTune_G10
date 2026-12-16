import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {AdminUsersView} from './AdminUsersPanel.jsx';
const base={status:'ready',users:[],query:{q:'',role:'',status:'',page:1},hasMore:false,pending:false,dialog:null,message:'',error:''};
const render=patch=>renderToStaticMarkup(<AdminUsersView state={{...base,...patch}} controller={{}}/>);
test('loading, empty, retry and denied states do not fabricate users',()=>{
  assert.match(render({status:'loading'}),/Đang tải/);assert.match(render({}),/Không tìm thấy/);
  assert.match(render({status:'error',error:'Failure'}),/Thử lại/);assert.doesNotMatch(render({status:'denied',error:'Denied'}),/<table|Tìm tài khoản/);
});
test('safe account display and confirmed reason dialog preserve pending protection',()=>{
  const user={user_id:'account',display_name:'<script>unsafe</script>',email:'fixture@test.invalid',role:'user',created_at:'2026-01-01',is_banned:false};
  const html=render({users:[user],pending:true,dialog:{user,reason:'Fixture reason'}});
  assert.match(html,/&lt;script&gt;/);assert.match(html,/role="dialog"/);assert.match(html,/Lý do khóa/);assert.match(html,/Đang lưu/);assert.match(html,/disabled/);assert.doesNotMatch(html,/<script>/);
});
