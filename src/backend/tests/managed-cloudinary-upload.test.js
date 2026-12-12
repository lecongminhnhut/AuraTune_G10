import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Writable} from 'node:stream';
import {createManagedCloudinaryUploader} from '../services/cloudinaryStorageService.js';

test('managed uploader requests authenticated non-overwriting media and exposes only object identity',async()=>{
  let options;const id='auratune/managed/11111111-1111-4111-8111-111111111111';
  const client={uploader:{upload_stream(opts,callback){options=opts;let size=0;return new Writable({write(chunk,_enc,done){size+=chunk.length;done();},final(done){callback(null,{public_id:id,resource_type:'video',type:'authenticated',bytes:size,secure_url:'https://private.invalid/secret'});done();}});}}};
  const uploader=createManagedCloudinaryUploader({getClient:()=>client});
  assert.deepEqual(await uploader.upload({objectId:id,audio:Buffer.from('fixture')}),{objectId:id});
  assert.equal(options.type,'authenticated');assert.equal(options.overwrite,false);assert.equal(options.unique_filename,false);
  assert.throws(()=>uploader.upload({objectId:'https://untrusted.invalid/file',audio:Buffer.from('x')}),TypeError);
});
test('managed uploader fails closed when the provider returns public media',async()=>{
  const id='auratune/managed/11111111-1111-4111-8111-111111111111';
  const client={uploader:{upload_stream(_options,callback){return new Writable({write(_chunk,_enc,done){done();},final(done){callback(null,{public_id:id,resource_type:'video',type:'upload',bytes:1});done();}});}}};
  await assert.rejects(createManagedCloudinaryUploader({getClient:()=>client}).upload({objectId:id,audio:Buffer.from('x')}),/mismatch/);
});
