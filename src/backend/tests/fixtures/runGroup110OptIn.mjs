// Run from src/backend. Only named, no-network disposable containers are used.
import {spawn} from 'node:child_process';
const runs=[
 ['auratune-admin-111-local','ADMIN_USER_PG_CONTAINER','admin-user-postgres.test.js','postgres'],
 ['auratune-moderation-112-local','ADMIN_SONG_PG_CONTAINER','admin-content-postgres.test.js','postgres'],
 ['auratune-stats-113-local','ADMIN_STATS_PG_CONTAINER','admin-stats-postgres.test.js','postgres'],
 ['auratune-091-profile-final','ARTIST_PROFILE_PG_CONTAINER','artist-profile-content-postgres.test.js','fixture'],
 ['auratune-follow-092-final','FOLLOW_PG_CONTAINER','follow-concurrency.test.js','auratune_follow_092'],
 ['auratune-lifecycle-093-local','STUDIO_LIFECYCLE_PG_CONTAINER','studio-lifecycle-postgres.test.js','fixture'],
 ['auratune-093-foundation-final-upload','STUDIO_UPLOAD_MIGRATION_CONTAINER','studio-upload-migration-postgres.test.js','fixture'],
 ['auratune-093-foundation-final-candidate','STUDIO_PG_CONTAINER','studio-operation-candidate.test.js','fixture'],
 ['auratune-093-foundation-final-http','STUDIO_UPLOAD_INTEGRATION_CONTAINER','studio-upload-integration.test.js','fixture'],
];
function run(cmd,args,env=process.env){return new Promise((resolve,reject)=>{const child=spawn(cmd,args,{stdio:'inherit',env});child.on('error',reject);child.on('close',code=>code?reject(Error(`${cmd} exited ${code}`)):resolve());});}
for(const [container,key,file,database] of runs) {
 let created=false;
 try {
  await run('docker',['run','--name',container,'--network','none','-e','POSTGRES_PASSWORD=fixture-only','-d','postgres:17-alpine']);created=true;
  // Short bounded readiness checks; no externally reachable database port.
  for(let attempt=0;attempt<30;attempt++) {
   try{await run('docker',['exec',container,'pg_isready','-h','127.0.0.1','-U','postgres']);break;}catch(error){if(attempt===29)throw error;await new Promise(r=>setTimeout(r,100));}
  }
  if(database!=='postgres')await run('docker',['exec',container,'createdb','-U','postgres',database]);
  console.log(`\nFIXTURE SUITE ${file}`);
  await run(process.execPath,['--test','tests/'+file],{...process.env,[key]:container,SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:'',SUPABASE_SERVICE_KEY:'',GOOGLE_APPLICATION_CREDENTIALS:'',NODE_OPTIONS:'--import=./tests/fixtures/localOnlyNetwork.mjs'});
 }finally{if(created)await run('docker',['rm','-f',container]);}
}
