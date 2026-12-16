import {test} from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import {login,refreshSession} from '../controllers/authController.js';
import {db} from '../repositories/authRepository.js';
import {formatUserResponse} from '../utils/authHelpers.js';
const response=()=>({status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;},clearCookie(){this.cleared=true;}});
test('password login rejects banned users without creating sessions or changing lockout',async t=>{
  t.mock.method(db,'findUserByEmail',async()=>({id:'internal',user_id:'canonical',is_banned:true,password_hash:bcrypt.hashSync('fixture',4)}));
  let writes=0;t.mock.method(db,'createSession',async()=>{writes++;});t.mock.method(db,'updateUser',async()=>{writes++;});
  const res=response();await login({body:{email:'fixture@test.invalid',password:'fixture'},headers:{}},res);
  assert.equal(res.statusCode,403);assert.equal(res.body.error.code,'USER_BANNED');assert.equal(writes,0);
});
test('wrong password hides banned account status',async t=>{
  t.mock.method(db,'findUserByEmail',async()=>({is_banned:true,password_hash:bcrypt.hashSync('correct',4)}));
  const banned=response();await login({body:{email:'x',password:'wrong'}},banned);
  db.findUserByEmail.mock.mockImplementation(async()=>null);
  const missing=response();await login({body:{email:'x',password:'wrong'}},missing);
  assert.equal(banned.statusCode,401);assert.deepEqual(banned.body,missing.body);
});
test('refresh rejects banned account and permanently revokes the refresh session',async t=>{
  const session={session_id:'old',user_id:'internal',is_revoked:false,expires_at:new Date(Date.now()+60000).toISOString(),inactive_at:new Date(Date.now()+60000).toISOString()};
  t.mock.method(db,'findSessionByTokenHash',async()=>session);t.mock.method(db,'findUserById',async()=>({is_banned:true}));
  let revoked=false;t.mock.method(db,'updateSession',async(_id,patch)=>{revoked=patch.is_revoked;});
  const res=response();await refreshSession({cookies:{auratune_refresh_token:'fixture'},headers:{}},res);
  assert.equal(res.statusCode,403);assert.equal(res.body.error.code,'USER_BANNED');assert.equal(revoked,true);assert.equal(res.cleared,true);
});
test('auth response uses the canonical signed account identifier without exposing internal identity',async t=>{
  t.mock.method(db,'getOAuthLinksForUser',async id=>{assert.equal(id,'internal');return [];});
  const user=await formatUserResponse({id:'internal',user_id:'canonical',email:'fixture@test.invalid',role:'admin',password_hash:'private'});
  assert.equal(user.id,'canonical');assert.equal(user.user_id,'canonical');assert.doesNotMatch(JSON.stringify(user),/internal|private/);
});
