-- Numbers fixed by hand from their Show math popup, when the app works one out wrong (see shared/pf1e/handFixes.js):
-- { key: { by, why } }, how much to add to the number and why.
ALTER TABLE characters ADD COLUMN IF NOT EXISTS fixes JSONB NOT NULL DEFAULT '{}';
ALTER TABLE companions ADD COLUMN IF NOT EXISTS fixes JSONB NOT NULL DEFAULT '{}';
