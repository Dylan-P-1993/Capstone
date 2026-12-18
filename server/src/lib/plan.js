// The rules for a GM's subscription. Kept apart from Stripe and the database so they're easy to test.

export const TRIAL_DAYS = 7;
// Stripe statuses that still let a GM play. past_due means Stripe is still retrying the card.
const RUNNING = ['trialing', 'active', 'past_due'];

/** Subscriptions only switch on once all three Stripe keys are set on the server. */
export const billingOn = () => Boolean(
  process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID && process.env.STRIPE_WEBHOOK_SECRET,
);

/**
 * What a GM account's subscription looks like to the app, from a users row.
 * locked means campaigns and encounters are read-only until they subscribe.
 */
export function planFor(row, on = billingOn()) {
  const running = RUNNING.includes(row.plan_status);
  return {
    free: Boolean(row.free_gm),
    status: row.plan_status ?? null,
    endsAt: row.plan_ends_at ?? null,
    cancels: Boolean(row.plan_cancels),
    locked: on && !row.free_gm && !running,
    trialDays: row.had_trial ? 0 : TRIAL_DAYS,
  };
}

/** True if a subscription with this status can still play. */
export const isRunning = (status) => RUNNING.includes(status);
