// Internal validation helpers; field names here are not an HTTP contract.
const invalid = () => { throw new TypeError('Invalid artist track input'); };
const genres = new Set(['vpop', 'indie', 'rnb', 'lofi', 'ballad', 'chill']);
export function parseDuration(value) {
  if (typeof value !== 'string' || !/^\d{1,2}:[0-5]\d$(?![\s\S])/.test(value)) return invalid();
  const [minutes, seconds] = value.split(':').map(Number);
  return minutes * 60 + seconds;
}
export function validateTitle(value, {edit} = {}) {
  if (typeof edit !== 'boolean' || typeof value !== 'string') return invalid();
  const title = value.trim();
  if (!title || (edit && [...title].length > 200)) return invalid();
  return title;
}
export function validateGenre(value) { if (!genres.has(value)) return invalid(); return value; }
export function validatePreference(value) { if (value !== 'active' && value !== 'hidden') return invalid(); return value; }
export function validateAlbumId(value) {
  if (value === undefined || value === null) return value;
  if (typeof value !== 'string' || !/^[1-9]\d{0,18}$(?![\s\S])/.test(value) || BigInt(value) > 9223372036854775807n) return invalid();
  return value;
}
export function validateRightsConfirmation(value) { if (value !== true) return invalid(); return true; }
// Internal normalized declaration. This does not establish ownership or an HTTP schema.
export function validateRightsDeclaration(value) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) return invalid();
  const allowed = ['confirmed','type','source','permission','attributionRequired','attribution'];
  if (Object.keys(value).some(key => !allowed.includes(key))) return invalid();
  validateRightsConfirmation(value.confirmed);
  if (!['self_owned','licensed','open'].includes(value.type)) return invalid();
  if (typeof value.attributionRequired !== 'boolean') return invalid();
  const field = (v, required) => {
    if (v == null && !required) return null;
    if (typeof v !== 'string' || !v.trim()) return invalid();
    return v.trim();
  };
  return {confirmed:true,type:value.type,source:field(value.source,value.type !== 'self_owned'),
    permission:field(value.permission,value.type !== 'self_owned'),
    attributionRequired:value.attributionRequired,attribution:field(value.attribution,value.attributionRequired)};
}
export function validateMetadataPatch(value) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) return invalid();
  const keys = Object.keys(value);
  if (!keys.length || keys.some(key => !['title','albumId','genre','duration'].includes(key))) return invalid();
  const result = {};
  for (const key of keys) {
    if (key === 'title') result.title = validateTitle(value.title, {edit:true});
    if (key === 'albumId') { if (value.albumId === undefined) return invalid(); result.albumId = validateAlbumId(value.albumId); }
    if (key === 'genre') result.genre = validateGenre(value.genre);
    if (key === 'duration') result.durationSeconds = parseDuration(value.duration);
  }
  return result;
}
