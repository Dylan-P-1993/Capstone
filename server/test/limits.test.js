import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limit } from '../src/lib/limits.js';

// Runs the middleware once and says whether the request got through, or the error status it stopped with.
const run = (mw, req) => {
  let result;
  const res = { set() {} };
  mw(req, res, (err) => { result = err ? err.status : 'ok'; });
  return result;
};

test('each address gets so many tries, counted per login name when asked', () => {
  const mw = limit({ max: 2, minutes: 15, message: 'Wait', by: (req) => req.body.login });
  const ann = { ip: '1.1.1.1', body: { login: 'Ann' } };
  assert.equal(run(mw, ann), 'ok');
  assert.equal(run(mw, { ...ann, body: { login: 'ANN' } }), 'ok');
  assert.equal(run(mw, ann), 429);
  // Another account from the same address, and the same account from another address, aren't stopped.
  assert.equal(run(mw, { ip: '1.1.1.1', body: { login: 'Bo' } }), 'ok');
  assert.equal(run(mw, { ip: '2.2.2.2', body: { login: 'Ann' } }), 'ok');
});

test('the count starts again once the window is over', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const mw = limit({ max: 1, minutes: 1, message: 'Wait' });
  const req = { ip: '3.3.3.3' };
  assert.equal(run(mw, req), 'ok');
  assert.equal(run(mw, req), 429);
  t.mock.timers.tick(61000);
  assert.equal(run(mw, req), 'ok');
});
