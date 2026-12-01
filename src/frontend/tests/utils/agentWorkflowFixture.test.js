import assert from 'node:assert/strict';
import test from 'node:test';
import { fixtureFaults, indie, listeners, mediaWave, occurrences, study } from '../../e2e/fixtures/agentWorkflowV2.js';

test('workflow fixtures preserve rank and occurrences and separate service failures from audio bytes', () => {
  const fault = fixtureFaults();
  for (const point of ['model_not_found', 'timeout', 'lost_playlist_write']) {
    fault.fail(point);
    assert.throws(() => fault.hit(point));
    assert.doesNotThrow(() => fault.hit('media'));
    fault.clear(point);
    assert.doesNotThrow(() => fault.hit(point));
  }
  const wave = mediaWave(1);
  assert.equal(new TextDecoder().decode(wave.slice(0, 4)), 'RIFF');
  assert.ok(wave.slice(44).some(Boolean));
  assert.notEqual(listeners.A, listeners.B);
  assert.deepEqual(study.map(track => track.instrumental), [true, false, true]);
  assert.equal(new Set(indie.map(track => track.id)).size, 5);
  assert.equal(new Set(occurrences.map(entry => entry.id)).size, 3);
  assert.deepEqual(occurrences.map(entry => entry.track.id), ['A', 'B', 'A']);
});
