import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFor } from '../src/lib/plan.js';

const gm = (fields = {}) => ({ plan_status: null, plan_ends_at: null, had_trial: false, free_gm: false, ...fields });

test('a new GM is locked and gets the 7-day trial once billing is on', () => {
  assert.deepEqual(
    { locked: planFor(gm(), true).locked, trialDays: planFor(gm(), true).trialDays },
    { locked: true, trialDays: 7 },
  );
  assert.equal(planFor(gm({ had_trial: true }), true).trialDays, 0);
});

test('trials, paid plans and late payments can play; cancelled plans cannot', () => {
  for (const status of ['trialing', 'active', 'past_due']) assert.equal(planFor(gm({ plan_status: status }), true).locked, false);
  for (const status of ['canceled', 'unpaid', 'incomplete_expired']) assert.equal(planFor(gm({ plan_status: status }), true).locked, true);
});

test('free GM accounts and a site without billing are never locked', () => {
  assert.equal(planFor(gm({ free_gm: true }), true).locked, false);
  assert.equal(planFor(gm(), false).locked, false);
});
