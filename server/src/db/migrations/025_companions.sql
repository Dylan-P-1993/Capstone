-- Animal companions, familiars and eidolons. Each belongs to a character and has its own sheet, worked out from its master's level.
CREATE TABLE IF NOT EXISTS companions (
  id           SERIAL PRIMARY KEY,
  character_id INTEGER     NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  kind         TEXT        NOT NULL CHECK (kind IN ('animal', 'familiar', 'eidolon')),
  name         VARCHAR(60) NOT NULL,
  base         TEXT        NOT NULL,
  -- Extra levels for its table, like Boon Companion's, or fewer.
  level_bonus  SMALLINT    NOT NULL DEFAULT 0 CHECK (level_bonus BETWEEN -20 AND 20),
  -- Its picks: ability increases, feats, skill ranks, evolutions, tricks (see cleanCompanionBuild in companions.js).
  build        JSONB       NOT NULL DEFAULT '{}',
  -- NULL means full health.
  hp_current   INTEGER,
  notes        TEXT        NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS companions_character_idx ON companions (character_id);
