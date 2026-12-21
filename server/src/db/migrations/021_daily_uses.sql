-- Uses spent today of abilities with daily uses (rage rounds, channel energy, spell-like abilities), by ability.
ALTER TABLE characters ADD COLUMN IF NOT EXISTS daily_used JSONB NOT NULL DEFAULT '{}';
