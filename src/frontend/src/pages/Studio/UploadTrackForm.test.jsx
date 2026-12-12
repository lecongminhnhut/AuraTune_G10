import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import UploadTrackForm from './UploadTrackForm.jsx';
test('upload form exposes owned album choices, MP3 input and explicit rights choice',()=>{
  const html=renderToStaticMarkup(<UploadTrackForm albums={[{id:'12',title:'Owned album'}]} onClose={()=>{}} onSuccess={()=>{}} />);
  assert.match(html,/Owned album/);assert.match(html,/Không có album/);assert.match(html,/audio\/mpeg/);assert.match(html,/Chọn một phương án/);assert.match(html,/Tôi xác nhận/);
});
