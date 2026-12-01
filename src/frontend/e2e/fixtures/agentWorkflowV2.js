export const listeners = Object.freeze({ A: 'listener-a/session-a', B: 'listener-b/session-b' });

const track = (id, evidence = {}) => ({ id, title: id, audioUrl: '/media/' + id + '.wav', ...evidence });
export const tracks = Object.freeze({
  C: track('C'), Q: track('Q'),
  A: track('A', { instrumental: true }), B: track('B', { instrumental: true }),
  V: track('V', { instrumental: false }),
  ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => {
    const id = 'I' + (i + 1);
    return [id, track(id, { indieViet: true })];
  })),
  X: track('X'),
});
export const study = [tracks.A, tracks.V, tracks.B];
export const indie = [tracks.I1, tracks.I2, tracks.I3, tracks.I4, tracks.I5];
export const occurrences = ['A', 'B', 'A'].map((id, index) => ({
  id: 'occ-' + (index + 1), track: tracks[id],
}));

export function mediaWave(seconds = 60) {
  const rate = 8000;
  const length = rate * seconds;
  const bytes = new Uint8Array(44 + length * 2);
  const view = new DataView(bytes.buffer);
  const ascii = (offset, text) => [...text].forEach((ch, i) => { bytes[offset + i] = ch.charCodeAt(0); });
  ascii(0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  ascii(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) view.setInt16(44 + i * 2, Math.sin(i * 440 * 2 * Math.PI / rate) * 2048, true);
  return bytes;
}

export function fixtureFaults() {
  const points = new Set();
  return {
    fail: (point) => points.add(point),
    clear: (point) => points.delete(point),
    hit(point) {
      if (points.has(point)) throw new Error('Injected fault: ' + point);
    },
  };
}
