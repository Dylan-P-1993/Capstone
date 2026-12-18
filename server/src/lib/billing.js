import Stripe from 'stripe';
import { query } from '../db/index.js';
import { isRunning } from './plan.js';

let client;
/** The Stripe connection, made the first time it's needed. */
export const stripe = () => (client ??= new Stripe(process.env.STRIPE_SECRET_KEY, fakeStripe()));

/** Local tests can set STRIPE_API_URL to talk to a pretend Stripe instead of the real one. */
function fakeStripe() {
  if (!process.env.STRIPE_API_URL) return undefined;
  const url = new URL(process.env.STRIPE_API_URL);
  return { host: url.hostname, port: url.port, protocol: url.protocol.replace(':', '') };
}

/** Asks Stripe for a customer's subscription and saves it on their account. Safe to call any number of times. */
export async function syncCustomer(customerId) {
  const { data } = await stripe().subscriptions.list({ customer: customerId, status: 'all', limit: 10 });
  // A running subscription wins over old cancelled ones; otherwise the newest.
  const sub = data.find((s) => isRunning(s.status)) ?? data[0];
  if (!sub) return;
  // Newer Stripe versions keep the renewal date on the subscription's item.
  const periodEnd = sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end ?? null;
  const endsAt = sub.status === 'trialing' ? sub.trial_end : periodEnd;
  await query(
    `UPDATE users SET plan_status = $2, plan_ends_at = to_timestamp($3), had_trial = had_trial OR $4, plan_cancels = $5
     WHERE stripe_customer_id = $1`,
    [customerId, sub.status, endsAt, data.some((s) => s.trial_start), Boolean(sub.cancel_at_period_end || sub.cancel_at)],
  );
}
