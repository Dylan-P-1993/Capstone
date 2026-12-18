-- GM accounts pay a monthly subscription through Stripe. Player accounts stay free.
ALTER TABLE users ADD COLUMN stripe_customer_id TEXT UNIQUE;
-- Stripe's own word for the subscription: trialing, active, past_due, canceled and so on. Null if they never subscribed.
ALTER TABLE users ADD COLUMN plan_status TEXT;
-- When the paid or trial time runs out unless it renews.
ALTER TABLE users ADD COLUMN plan_ends_at TIMESTAMPTZ;
-- True when they've cancelled, so the plan stops at plan_ends_at instead of renewing.
ALTER TABLE users ADD COLUMN plan_cancels BOOLEAN NOT NULL DEFAULT false;
-- Each GM gets the free trial once.
ALTER TABLE users ADD COLUMN had_trial BOOLEAN NOT NULL DEFAULT false;
-- A GM account the owner gives away for free, like their own.
ALTER TABLE users ADD COLUMN free_gm BOOLEAN NOT NULL DEFAULT false;

-- GM accounts made before subscriptions existed stay free.
UPDATE users SET free_gm = true WHERE account_type = 'gm';
