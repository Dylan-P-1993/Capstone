-- A companion's daily uses spent today, like an eidolon's breath weapon: { key: uses }. A night's rest clears it.
ALTER TABLE companions ADD COLUMN IF NOT EXISTS daily_used JSONB NOT NULL DEFAULT '{}';
