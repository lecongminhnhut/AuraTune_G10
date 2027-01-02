import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

test('both recommendation routes pass the server media setting to their service', async t => {
  const hooks = registerHooks({
    load(url, context, next) {
      if (!/\/services\/(?:moodRecommendationService|recommendationService)\.js$/.test(url)) {
        return next(url, context);
      }
      return { format: 'module', shortCircuit: true, source: `
        export const calls = [];
        export function getMoodRecommendationsService(options) {
          calls.push(options.managedMediaReady);
          return { items: [], tag: options.tag };
        }
        export function getPersonalizedRecommendations(userId, options) {
          calls.push(options.managedMediaReady);
          return { items: [], userId };
        }
      ` };
    },
  });
  t.after(() => hooks.deregister());
  for (const [name, handler] of [
    ['recommendation', 'getPersonalizedRecommendations'],
    ['moodRecommendation', 'getMoodContextRecommendations'],
  ]) {
    const controller = await import('../../controllers/' + name + 'Controller.js');
    const { calls } = await import('../../services/' + name + 'Service.js');
    const res = { status(code) { assert.equal(code, 200); return this; }, json() {} };
    for (const managedMediaReady of [false, true]) {
      await controller[handler]({ app: { locals: { managedMediaReady } }, user: { id: 'a' }, query: { tag: 'chill' } }, res);
    }
    assert.deepEqual(calls, [false, true], name);
  }
});
