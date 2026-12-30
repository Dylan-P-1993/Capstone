import { Router } from 'express';
import { query } from '../db/index.js';
import { HttpError, wrap, appUrl } from '../lib/http.js';
import { requireUser, requireAccount } from '../middleware/auth.js';
import { stripe, syncCustomer } from '../lib/billing.js';
import { billingOn, isRunning, TRIAL_DAYS } from '../lib/plan.js';

const router = Router();

/** Stops billing routes until the Stripe keys are set. */
function needsBilling(req, res, next) {
  if (!billingOn()) return next(new HttpError(404, 'GM subscriptions aren’t set up yet'));
  next();
}

// GET /api/billing/config  ->  what the app should offer: the GM price and the ad slot, or null when they're switched off.
router.get('/config', (req, res) => {
  const ads = process.env.ADSENSE_CLIENT && process.env.ADSENSE_SLOT
    ? { client: process.env.ADSENSE_CLIENT, slot: process.env.ADSENSE_SLOT }
    : null;
  const plan = billingOn() ? { price: process.env.GM_PRICE_LABEL || '$4.99 a month', trialDays: TRIAL_DAYS } : null;
  // Where people write to about privacy or their account, shown on the privacy and terms pages.
  // Who runs Grimoire and whose laws the terms follow, for the terms and privacy pages.
  res.json({
    plan, ads, contact: process.env.SUPPORT_EMAIL || null,
    operator: process.env.OPERATOR_NAME || null, region: process.env.LEGAL_REGION || null,
  });
});

router.use(requireUser, requireAccount('gm'), needsBilling);

/** The GM's Stripe customer id, made the first time they subscribe. */
async function customerFor(user) {
  const { rows } = await query('SELECT stripe_customer_id FROM users WHERE id = $1', [user.id]);
  if (rows[0].stripe_customer_id) return rows[0].stripe_customer_id;
  const customer = await stripe().customers.create({ email: user.email, metadata: { userId: String(user.id) } });
  // If two tabs raced, keep whichever customer was saved first.
  const { rows: saved } = await query(
    `UPDATE users SET stripe_customer_id = COALESCE(stripe_customer_id, $2) WHERE id = $1 RETURNING stripe_customer_id`,
    [user.id, customer.id],
  );
  return saved[0].stripe_customer_id;
}

// POST /api/billing/checkout  ->  { url }  Stripe's payment page for the GM plan, with the free trial if they haven't had it.
router.post('/checkout', wrap(async (req, res) => {
  if (isRunning(req.user.plan.status)) throw new HttpError(409, 'Your GM plan is already running');
  const session = await stripe().checkout.sessions.create({
    mode: 'subscription',
    customer: await customerFor(req.user),
    client_reference_id: String(req.user.id),
    line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
    // Lets GMs type a discount code made in Stripe, like a founders' price.
    allow_promotion_codes: true,
    // Stripe Tax adds sales tax or VAT where it's owed, once it's set up in Stripe and STRIPE_AUTOMATIC_TAX=true.
    ...(process.env.STRIPE_AUTOMATIC_TAX === 'true' && {
      automatic_tax: { enabled: true }, billing_address_collection: 'required',
      customer_update: { address: 'auto', name: 'auto' }, tax_id_collection: { enabled: true },
    }),
    ...(req.user.plan.trialDays && { subscription_data: { trial_period_days: req.user.plan.trialDays } }),
    success_url: `${appUrl()}/gm?plan=started`,
    cancel_url: `${appUrl()}/gm`,
  });
  res.json({ url: session.url });
}));

// POST /api/billing/portal  ->  { url }  Stripe's page for changing the card or cancelling.
router.post('/portal', wrap(async (req, res) => {
  const { rows } = await query('SELECT stripe_customer_id FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0].stripe_customer_id) throw new HttpError(400, 'You haven’t started a GM plan yet');
  const session = await stripe().billingPortal.sessions.create({
    customer: rows[0].stripe_customer_id,
    return_url: `${appUrl()}/gm?plan=changed`,
  });
  res.json({ url: session.url });
}));

// POST /api/billing/sync  Checks Stripe straight away after checkout, in case its message to us hasn't arrived yet.
router.post('/sync', wrap(async (req, res) => {
  const { rows } = await query('SELECT stripe_customer_id FROM users WHERE id = $1', [req.user.id]);
  if (rows[0].stripe_customer_id) await syncCustomer(rows[0].stripe_customer_id);
  res.status(204).end();
}));

export default router;

/**
 * POST /api/billing/webhook  Stripe tells us here when a subscription starts, renews, fails or ends.
 * Needs the raw request body to check Stripe's signature, so app.js mounts it before the JSON parser.
 */
export const stripeWebhook = wrap(async (req, res) => {
  if (!billingOn()) throw new HttpError(404, 'GM subscriptions aren’t set up yet');
  let event;
  try {
    event = stripe().webhooks.constructEvent(req.body, req.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new HttpError(400, 'That message isn’t signed by Stripe');
  }
  // Messages can arrive out of order, so ask Stripe for the latest state instead of trusting this one.
  if (event.type.startsWith('customer.subscription.')) await syncCustomer(event.data.object.customer);
  res.json({ received: true });
});
