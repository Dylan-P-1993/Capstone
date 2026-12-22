-- What wears a character down until it heals or is restored: ability damage and drain, negative levels, nonlethal damage.
ALTER TABLE characters
  ADD COLUMN IF NOT EXISTS ability_damage  JSONB    NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS ability_drain   JSONB    NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS negative_levels SMALLINT NOT NULL DEFAULT 0 CHECK (negative_levels BETWEEN 0 AND 40),
  ADD COLUMN IF NOT EXISTS nonlethal       INTEGER  NOT NULL DEFAULT 0 CHECK (nonlethal >= 0);
-- An item's weight in pounds, for items with no rules entry to read it from (homebrew and custom gear).
ALTER TABLE character_items ADD COLUMN IF NOT EXISTS weight NUMERIC(8, 2);
