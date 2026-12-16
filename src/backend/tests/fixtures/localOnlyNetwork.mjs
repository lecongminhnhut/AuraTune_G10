// Optional test preload: fail closed on accidental external service access.
import http from 'node:http';
import https from 'node:https';
import {syncBuiltinESMExports} from 'node:module';
function allowed(host) {return ['localhost','127.0.0.1','::1','[::1]'].includes(host);}
function check(value) {
  const url=typeof value==='string'||value instanceof URL?new URL(value):null;
  const host=url?.hostname||value?.hostname||value?.host?.split(':')[0]||'localhost';
  if(!allowed(host))throw Error('External service access is disabled in fixture verification');
}
for(const module of [http,https])for(const method of ['request','get']) {
  const original=module[method];module[method]=function(...args){check(args[0]);return original.apply(this,args);};
}
syncBuiltinESMExports();
const originalFetch=globalThis.fetch;
globalThis.fetch=function(input,...args){check(input instanceof Request?input.url:input);return originalFetch(input,...args);};
