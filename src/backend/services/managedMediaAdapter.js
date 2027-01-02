import { Readable } from 'node:stream';
import https from 'node:https';
import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { getCloudinary } from '../config/cloudinary.js';

const MAX_MANAGED_AUDIO_BYTES = 52428800; // 50 MiB

export function isPrivateOrReservedIp(address) {
  if (typeof address !== 'string') return true;
  const normalized = address.trim().toLowerCase();

  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice(7);
    if (mapped.includes('.')) return isPrivateOrReservedIp(mapped);
    const parts = mapped.split(':');
    if (parts.length === 2) {
      const hi = Number.parseInt(parts[0], 16);
      const lo = Number.parseInt(parts[1], 16);
      if (Number.isInteger(hi) && Number.isInteger(lo)) {
        return isPrivateOrReservedIp(`${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`);
      }
    }
    return true;
  }

  const version = isIP(normalized);
  if (version === 4) {
    const octets = normalized.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b, c] = octets;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 192 && b === 168) return true;
    if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    return false;
  }

  if (version === 6) {
    return normalized === '::' || normalized === '::1' || /^(f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]|ff[0-9a-f]{2}):/.test(normalized);
  }

  return true;
}

export function parseTrustedLegacyMediaUrl(
  sourceUrl,
  { cloudName = process.env.CLOUDINARY_CLOUD_NAME, supabaseUrl = process.env.SUPABASE_URL } = {},
) {
  if (typeof sourceUrl !== 'string' || !sourceUrl.trim()) return null;
  let url;
  try {
    url = new URL(sourceUrl.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  if (isIP(url.hostname) !== 0 || url.pathname.split('/').some((part) => part === '.' || part === '..')) return null;

  if (/^[A-Za-z0-9_-]+$/.test(cloudName || '') && url.hostname === 'res.cloudinary.com' && url.pathname.startsWith(`/${cloudName}/`)) {
    return url;
  }

  if (typeof supabaseUrl === 'string' && supabaseUrl.trim()) {
    try {
      const sb = new URL(supabaseUrl.trim());
      if (sb.protocol === 'https:' && !sb.port && isIP(sb.hostname) === 0 && url.hostname === sb.hostname && url.pathname.startsWith('/storage/v1/object/public/')) {
        return url;
      }
    } catch {
      // Bỏ qua nếu SUPABASE_URL không hợp lệ
    }
  }

  return null;
}

export function isSupportedLegacyManagedAudioUrl(sourceUrl, options) {
  return parseTrustedLegacyMediaUrl(sourceUrl, options) !== null;
}

async function resolveVerifiedPublicAddress(hostname, lookupImpl = dnsLookup) {
  const records = await lookupImpl(hostname, { all: true, verbatim: true });
  if (!Array.isArray(records) || records.length === 0) throw Error('Media unavailable');
  for (const record of records) {
    if (!record || (record.family !== 4 && record.family !== 6) || isPrivateOrReservedIp(record.address)) {
      throw Error('Media unavailable');
    }
  }
  return records[0];
}

function pinnedHttpsRequest(url, pinned, { method = 'GET', headers = {}, signal } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        protocol: 'https:',
        hostname: url.hostname,
        port: 443,
        path: `${url.pathname}${url.search}`,
        method,
        headers,
        signal,
        servername: url.hostname,
        lookup(_host, opts, cb) {
          if (typeof opts === 'function') return opts(null, pinned.address, pinned.family);
          if (opts?.all) return cb(null, [{ address: pinned.address, family: pinned.family }]);
          return cb(null, pinned.address, pinned.family);
        },
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400) {
          res.resume();
          req.destroy();
          reject(Error('Media unavailable'));
          return;
        }
        resolve(res);
      },
    );
    req.on('error', reject);
    req.end();
  });
}

function pipeBoundedWebStream(responseBody, { start, end, isPartial, controller, output, requireExactEnd = false }) {
  const expectedBytes = end - start + 1;
  const input = Readable.fromWeb(responseBody);
  let streamOffset = 0;
  let emittedBytes = 0;
  let terminalByte = null;
  let finished = false;

  const stopUpstream = () => {
    finished = true;
    controller.abort();
    input.destroy();
  };

  input.on('error', (error) => {
    if (!finished) output.destroy(error);
  });

  input.on('data', (rawChunk) => {
    if (finished) return;
    const chunk = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(rawChunk);
    const chunkStart = streamOffset;
    streamOffset += chunk.length;

    if (streamOffset > MAX_MANAGED_AUDIO_BYTES) {
      stopUpstream();
      output.destroy(Error('Media unavailable'));
      return;
    }

    if (isPartial) {
      if (emittedBytes + chunk.length > expectedBytes) {
        stopUpstream();
        output.destroy(Error('Media unavailable'));
        return;
      }
      emittedBytes += chunk.length;
      // Do not satisfy the downstream Content-Length until exact upstream EOF.
      // Retain only one byte (not the entire final chunk); ignore empty chunks.
      let deliver = chunk;
      if (requireExactEnd && emittedBytes === expectedBytes && chunk.length > 0) {
        terminalByte = Buffer.from(chunk.subarray(-1));
        deliver = chunk.subarray(0, -1);
      }
      if (deliver.length && !output.push(deliver)) input.pause();
      if (emittedBytes === expectedBytes && !requireExactEnd) {
        stopUpstream();
        output.push(null);
      }
      return;
    }

    // Upstream trả 200 (bỏ qua Range): cắt đúng đoạn [start, end] theo luồng và abort ngay khi đủ byte.
    if (streamOffset <= start) return;
    const sliceStart = Math.max(0, start - chunkStart);
    const sliceEnd = Math.min(chunk.length, end - chunkStart + 1);
    const slice = chunk.subarray(sliceStart, sliceEnd);
    emittedBytes += slice.length;
    if (!output.push(slice)) input.pause();

    if (streamOffset > end || emittedBytes >= expectedBytes) {
      stopUpstream();
      output.push(null);
    }
  });

  output._read = () => {
    if (!finished) input.resume();
  };

  input.on('end', () => {
    if (finished) return;
    if (emittedBytes !== expectedBytes) {
      output.destroy(Error('Media unavailable'));
      return;
    }
    finished = true;
    if (terminalByte) output.push(terminalByte);
    output.push(null);
  });

  output.on('close', () => {
    if (!finished) stopUpstream();
  });
}

export async function openLegacyManagedSource(
  sourceUrl,
  { fetchImpl, lookupImpl = dnsLookup, cloudName, supabaseUrl } = {},
) {
  const url = parseTrustedLegacyMediaUrl(sourceUrl, { cloudName, supabaseUrl });
  if (!url) throw Error('Media unavailable');

  const pinned = await resolveVerifiedPublicAddress(url.hostname, lookupImpl);

  const performRequest = async ({ method, headers, signal }) => {
    if (typeof fetchImpl === 'function') {
      const res = await fetchImpl(url, { method, headers, redirect: 'error', signal });
      return {
        status: res.status,
        ok: res.ok,
        getHeader: (name) => res.headers.get(name),
        body: res.body,
      };
    }
    const res = await pinnedHttpsRequest(url, pinned, { method, headers, signal });
    return {
      status: res.statusCode,
      ok: res.statusCode >= 200 && res.statusCode < 300,
      getHeader: (name) => {
        const val = res.headers[name.toLowerCase()];
        return Array.isArray(val) ? val.join(', ') : (val ?? null);
      },
      body: Readable.toWeb(res),
      onHeadDone: () => res.resume(),
    };
  };

  const head = await performRequest({ method: 'HEAD', headers: {}, signal: AbortSignal.timeout(10000) });
  head.onHeadDone?.();
  const size = Number(head.getHeader('content-length'));
  if (!head.ok || !Number.isSafeInteger(size) || size < 1 || size > MAX_MANAGED_AUDIO_BYTES) {
    throw Error('Media unavailable');
  }

  const rawType = head.getHeader('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
  const contentType = rawType.startsWith('audio/') || rawType === 'application/ogg' ? rawType : 'audio/mpeg';

  return {
    type: 'legacy-managed',
    size,
    contentType,
    createReadStream({ start, end }) {
      const controller = new AbortController();
      const output = new Readable({
        read() {},
        destroy(error, callback) {
          controller.abort();
          callback(error);
        },
      });

      performRequest({
        method: 'GET',
        headers: { Range: `bytes=${start}-${end}` },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
      })
        .then((response) => {
          if (response.status === 206) {
            if (response.getHeader('content-range') !== `bytes ${start}-${end}/${size}` || !response.body) {
              throw Error('Media unavailable');
            }
            pipeBoundedWebStream(response.body, { start, end, isPartial: true, controller, output });
            return;
          }
          if (response.status === 200 && response.body) {
            pipeBoundedWebStream(response.body, { start, end, isPartial: false, controller, output });
            return;
          }
          throw Error('Media unavailable');
        })
        .catch((error) => output.destroy(error));

      return output;
    },
  };
}

// resolveObject is a trusted server-side lookup returning an internal provider ID.
// It must never return a caller-supplied URL. This adapter is not enabled by default.
export function createManagedMediaAdapter({resolveObject,fetchImpl=fetch,cloudinary=getCloudinary()}={}) {
  if(typeof resolveObject!=='function')throw new TypeError('Internal media lookup required');
  return {async open(songId) {
    const object=await resolveObject(songId);
    if(typeof object!=='string' || !/^[A-Za-z0-9_/-]{1,512}$/.test(object) || object.split('/').some(part=>!part || part==='.' || part==='..'))throw Error('Media unavailable');
    const config=cloudinary.config();
    if(!/^[A-Za-z0-9_-]+$/.test(config.cloud_name || ''))throw Error('Media unavailable');
    const signed=cloudinary.url(object,{resource_type:'video',type:'authenticated',sign_url:true,secure:true});
    const url=new URL(signed);
    if(url.protocol!=='https:' || url.hostname!=='res.cloudinary.com' || url.port || url.username || url.password || !url.pathname.startsWith('/'+config.cloud_name+'/video/authenticated/'))throw Error('Media unavailable');
    const head=await fetchImpl(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(10000)});
    const size=Number(head.headers.get('content-length'));
    if(!head.ok || !Number.isSafeInteger(size) || size<1 || size>52428800)throw Error('Media unavailable');
    return {type:'managed',size,contentType:'audio/mpeg',createReadStream({start,end}) {
      const controller=new AbortController();const output=new Readable({read(){},destroy(error,callback){controller.abort();callback(error);}});
      fetchImpl(url,{headers:{Range:`bytes=${start}-${end}`},redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])}).then(async response=>{
        if(response.status!==206 || response.headers.get('content-range')!==`bytes ${start}-${end}/${size}` || !response.body) {
          // Cancel even when no reader was attached; preserve the public error.
          try { await response.body?.cancel(); } catch { /* upstream may already be closed */ }
          throw Error('Media unavailable');
        }
        if (output.destroyed) { await response.body.cancel(); return; }
        // A matching Content-Range alone does not prove the body length.
        // Require an exact upstream EOF and use the existing bounded stream path.
        pipeBoundedWebStream(response.body, {start,end,isPartial:true,controller,output,requireExactEnd:true});
      }).catch(error=>output.destroy(error));
      return output;
    }};
  }};
}
