// A bounded frame-header screening only. A successful result is NOT upload approval:
// a reviewed decoder/parser must validate the actual audio before acceptance.
export const MAX_AUDIO_BYTES = 52_428_800;
const invalid = () => { throw new TypeError('Invalid audio input'); };
export function validateAudioSize(size) {
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_AUDIO_BYTES) return invalid();
  return size;
}
export function inspectMp3Frames(data) {
  if (!Buffer.isBuffer(data)) return invalid();
  validateAudioSize(data.length);
  let offset = 0;
  // Skip a bounded ID3v2.3 or v2.4 tag using its sync-safe size.
  if (data.subarray(0,3).equals(Buffer.from('ID3'))) {
    if (data.length < 10 || ![3,4].includes(data[3]) || data[4] === 255 || data[6] & 128 || data[7] & 128 || data[8] & 128 || data[9] & 128) return invalid();
    const size = data[6]*2097152 + data[7]*16384 + data[8]*128 + data[9];
    offset = 10 + size + (data[3] === 4 && (data[5] & 0x10) ? 10 : 0);
  }
  // Inspect at most two consecutive MPEG-1 Layer III frames; variable bitrate is allowed.
  const bitrates = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];
  const rates = [44100,48000,32000];
  for (let i=0; i<2; i++) {
    if (offset + 4 > data.length) return invalid();
    const [a,b,c] = data.subarray(offset,offset+3);
    const bitrate = bitrates[c >> 4], rate = rates[(c >> 2) & 3];
    if (a !== 0xff || (b & 0xfe) !== 0xfa || !bitrate || !rate) return invalid();
    const length = Math.floor(144000 * bitrate / rate) + ((c >> 1) & 1);
    if (offset + length > data.length) return invalid();
    offset += length;
  }
  return {status:'needs_decoder_validation'};
}

import {spawn} from 'node:child_process';
import {fileTypeFromBuffer} from 'file-type';
let activeDecoders = 0;
const MAX_CONCURRENT_DECODES = 2;

// Fixed stdin-only invocations; never pass caller-controlled URLs or paths.
function runAudioTool(binary, args, data, {timeoutMs, signal}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Audio validation aborted'));
    let child;
    try { child = spawn(binary, args, {stdio:['pipe','pipe','pipe'], windowsHide:true}); }
    catch { return reject(new Error('Audio tool unavailable')); }
    let output = '', bytes = 0, reason;
    const stop = message => { if (!reason) reason = message; child.kill('SIGKILL'); };
    const timer = setTimeout(() => stop('Audio validation timed out'), timeoutMs);
    const abort = () => stop('Audio validation aborted');
    signal?.addEventListener('abort', abort, {once:true});
    if (signal?.aborted) abort();
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > 65536) return stop('Audio tool output exceeded limit');
      if (stream === child.stdout) output += chunk.toString('utf8');
    });
    child.stdin.on('error', () => {});
    child.on('error', () => { reason ||= 'Audio tool unavailable'; });
    child.on('close', code => {
      clearTimeout(timer); signal?.removeEventListener('abort', abort);
      if (reason || code !== 0) return reject(new Error(reason || 'Audio decoding failed'));
      resolve(output);
    });
    child.stdin.end(data);
  });
}

// This isolated helper validates a bounded Buffer and does not use filenames or MIME.
// Decode success is not proof of perfect bitstream integrity or copyright ownership.
export async function validateMp3Audio(data, {ffmpegPath='ffmpeg', ffprobePath='ffprobe', timeoutMs=15000, signal}={}) {
  if (!Buffer.isBuffer(data)) return invalid();
  validateAudioSize(data.length);
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000) return invalid();
  if (signal?.aborted) throw new Error('Audio validation aborted');
  if (activeDecoders >= MAX_CONCURRENT_DECODES) throw new Error('Audio validation busy');
  activeDecoders++;
  try {
  const detected = await fileTypeFromBuffer(data);
  if (detected?.mime !== 'audio/mpeg') throw new Error('Unsupported audio format');
  const opts={timeoutMs,signal};
  const info=await runAudioTool(ffprobePath,['-v','error','-protocol_whitelist','pipe','-f','mp3','-i','pipe:0','-show_entries','stream=codec_name,codec_type','-of','json'],data,opts);
  let streams;
  try { streams=JSON.parse(info).streams; } catch { throw new Error('Invalid audio stream inspection'); }
  if (!Array.isArray(streams) || !streams.some(s=>s.codec_type==='audio' && s.codec_name==='mp3')) throw new Error('MP3 audio stream missing');
  await runAudioTool(ffmpegPath,['-nostdin','-v','error','-xerror','-err_detect','explode','-protocol_whitelist','pipe','-f','mp3','-i','pipe:0','-map','0:a:0','-f','null','-'],data,opts);
  return {status:'decoded'};
  } finally { activeDecoders--; }
}
