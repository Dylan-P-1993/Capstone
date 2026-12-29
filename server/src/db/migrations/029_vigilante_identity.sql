-- A vigilante's dual identity (see shared/pf1e/identity.js): which one they're in, the vigilante identity's name,
-- alignment and look, each identity's worn gear, and the skills picked for Social Grace.
ALTER TABLE characters ADD COLUMN IF NOT EXISTS identity JSONB NOT NULL DEFAULT '{}';
