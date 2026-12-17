-- The spells a character knows or keeps in a spellbook, one row per spell per casting class.
-- Prepared casters set how many copies they prepared today; times_cast counts the copies used up.
CREATE TABLE character_spells (
  id           SERIAL PRIMARY KEY,
  character_id INTEGER      NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  class_id     VARCHAR(255) NOT NULL,
  spell_id     VARCHAR(255) NOT NULL REFERENCES rule_entries(id),
  level        SMALLINT     NOT NULL CHECK (level BETWEEN 0 AND 9),
  prepared     SMALLINT     NOT NULL DEFAULT 0 CHECK (prepared BETWEEN 0 AND 20),
  times_cast   SMALLINT     NOT NULL DEFAULT 0 CHECK (times_cast >= 0),
  CONSTRAINT character_spells_one_each UNIQUE (character_id, class_id, spell_id)
);
CREATE INDEX character_spells_character_id_idx ON character_spells (character_id);

-- Spell slots spontaneous casters have used today, as { classId: { level: used } }.
ALTER TABLE characters ADD COLUMN spell_slots_used JSONB NOT NULL DEFAULT '{}';

-- Spells and potions working on a character right now, like Mage Armor. Each bonus is { stat, type, value }.
CREATE TABLE character_effects (
  id           SERIAL PRIMARY KEY,
  character_id INTEGER      NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  name         VARCHAR(100) NOT NULL,
  source       VARCHAR(100) NOT NULL,
  bonuses      JSONB        NOT NULL DEFAULT '[]',
  note         VARCHAR(300),
  duration     VARCHAR(60),
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX character_effects_character_id_idx ON character_effects (character_id);

-- How many of an item the character carries, charges left in a wand, and which usable item it is (see shared/pf1e/items.js).
ALTER TABLE character_items
  ADD COLUMN quantity SMALLINT NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 9999),
  ADD COLUMN charges  SMALLINT CHECK (charges BETWEEN 0 AND 50),
  ADD COLUMN use_id   VARCHAR(40);
