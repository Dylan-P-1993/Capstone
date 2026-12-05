-- Creates all of Grimoire's tables.
-- Deleting a campaign also deletes its characters, encounters and notes.

-- Updates the updated_at time whenever a row changes.
CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Accounts and campaigns

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  username      VARCHAR(30)  NOT NULL CONSTRAINT users_username_key UNIQUE,
  email         VARCHAR(255) NOT NULL CONSTRAINT users_email_key UNIQUE,
  password_hash TEXT         NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE campaigns (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  game_system VARCHAR(20)  NOT NULL DEFAULT 'pf1e',
  invite_code VARCHAR(12)  NOT NULL CONSTRAINT campaigns_invite_code_key UNIQUE,
  gm_id       INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE campaign_members (
  id          SERIAL PRIMARY KEY,
  campaign_id INTEGER     NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id     INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        VARCHAR(10) NOT NULL CHECK (role IN ('gm', 'player')),
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT campaign_members_campaign_user_key UNIQUE (campaign_id, user_id)
);
CREATE INDEX campaign_members_user_id_idx ON campaign_members (user_id);

CREATE TABLE notes (
  id          SERIAL PRIMARY KEY,
  campaign_id INTEGER      NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id     INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       VARCHAR(120) NOT NULL,
  body        TEXT         NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX notes_campaign_user_idx ON notes (campaign_id, user_id);
CREATE TRIGGER notes_updated_at BEFORE UPDATE ON notes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Rules library

CREATE TABLE rule_entries (
  id          VARCHAR(255) PRIMARY KEY,              -- e.g. 'pf1e:crb:spells/fireball'
  game_system VARCHAR(20)  NOT NULL,
  kind        VARCHAR(30)  NOT NULL,                 -- spell, feat, class, race, creature, rule, item, condition...
  subtype     VARCHAR(60),
  name        VARCHAR(200) NOT NULL,
  source_book VARCHAR(100) NOT NULL,
  license_id  VARCHAR(20)  NOT NULL,                 -- e.g. 'OGL-1.0a'
  attribution TEXT         NOT NULL,                 -- shown on every entry
  summary     TEXT,
  body_html   TEXT         NOT NULL,                 -- cleaned up before it's added
  tags        TEXT[]       NOT NULL DEFAULT '{}',
  data        JSONB        NOT NULL DEFAULT '{}',    -- extra stats, like a class's hit die or a monster's HP
  parent_id   VARCHAR(255) REFERENCES rule_entries(id) ON DELETE SET NULL,
  search      TSVECTOR GENERATED ALWAYS AS (
                setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
                setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
                setweight(to_tsvector('english', coalesce(body_html, '')), 'C')
              ) STORED
);
CREATE INDEX rule_entries_lower_name_idx ON rule_entries (lower(name));
CREATE INDEX rule_entries_kind_idx ON rule_entries (game_system, kind);
CREATE INDEX rule_entries_parent_id_idx ON rule_entries (parent_id);
CREATE INDEX rule_entries_search_idx ON rule_entries USING GIN (search);

CREATE TABLE bookmarks (
  user_id    INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_id   VARCHAR(255) NOT NULL REFERENCES rule_entries(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, entry_id)
);

-- Characters

CREATE TABLE characters (
  id           SERIAL PRIMARY KEY,
  campaign_id  INTEGER      NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id      INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         VARCHAR(80)  NOT NULL,
  race_id      VARCHAR(255) NOT NULL REFERENCES rule_entries(id),
  -- Which ability gets the +2 for humans, half-elves and half-orcs.
  racial_bonus VARCHAR(3)   CHECK (racial_bonus IN ('str', 'dex', 'con', 'int', 'wis', 'cha')),
  alignment    VARCHAR(2)   CHECK (alignment IN ('LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE')),
  -- Ability scores before race bonuses.
  str          SMALLINT     NOT NULL CHECK (str BETWEEN 1 AND 40),
  dex          SMALLINT     NOT NULL CHECK (dex BETWEEN 1 AND 40),
  con          SMALLINT     NOT NULL CHECK (con BETWEEN 1 AND 40),
  int          SMALLINT     NOT NULL CHECK (int BETWEEN 1 AND 40),
  wis          SMALLINT     NOT NULL CHECK (wis BETWEEN 1 AND 40),
  cha          SMALLINT     NOT NULL CHECK (cha BETWEEN 1 AND 40),
  hp_current   INTEGER      NOT NULL,
  hp_temp      INTEGER      NOT NULL DEFAULT 0 CHECK (hp_temp >= 0),
  stats_locked BOOLEAN      NOT NULL DEFAULT true,
  gestalt      BOOLEAN      NOT NULL DEFAULT false,  -- two classes leveled side by side
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX characters_campaign_id_idx ON characters (campaign_id);
CREATE INDEX characters_user_id_idx ON characters (user_id);
CREATE TRIGGER characters_updated_at BEFORE UPDATE ON characters
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- One row per class, so a character can have more than one.
CREATE TABLE character_classes (
  id           SERIAL PRIMARY KEY,
  character_id INTEGER      NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  class_id     VARCHAR(255) NOT NULL REFERENCES rule_entries(id),
  levels       SMALLINT     NOT NULL CHECK (levels BETWEEN 1 AND 20),
  track        SMALLINT     NOT NULL DEFAULT 1 CHECK (track IN (1, 2)),  -- 2 is only used for gestalt
  CONSTRAINT character_classes_character_class_key UNIQUE (character_id, class_id)
);

CREATE TABLE character_skills (
  character_id INTEGER     NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  skill_name   VARCHAR(50) NOT NULL,                 -- e.g. 'Knowledge (arcana)'
  ranks        SMALLINT    NOT NULL CHECK (ranks >= 0),
  PRIMARY KEY (character_id, skill_name)
);

CREATE TABLE character_feats (
  character_id INTEGER      NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  feat_id      VARCHAR(255) NOT NULL REFERENCES rule_entries(id),
  PRIMARY KEY (character_id, feat_id)
);

CREATE TABLE character_items (
  id             SERIAL PRIMARY KEY,
  character_id   INTEGER      NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  entry_id       VARCHAR(255) REFERENCES rule_entries(id) ON DELETE SET NULL,  -- null for custom gear
  name           VARCHAR(100) NOT NULL,
  category       VARCHAR(10)  NOT NULL CHECK (category IN ('weapon', 'armor', 'shield', 'gear')),
  armor_bonus    SMALLINT     NOT NULL DEFAULT 0,
  max_dex        SMALLINT,
  armor_check    SMALLINT     NOT NULL DEFAULT 0,    -- armor check penalty
  enhancement    SMALLINT     NOT NULL DEFAULT 0,
  damage_dice    VARCHAR(10),                        -- e.g. '1d6' for a Medium weapon
  crit           VARCHAR(12),                        -- e.g. '18–20/×2'
  attack_ability VARCHAR(3)   CHECK (attack_ability IN ('str', 'dex')),
  ranged         BOOLEAN      NOT NULL DEFAULT false,
  two_handed     BOOLEAN      NOT NULL DEFAULT false,  -- adds 1½ × Strength to damage
  equipped       BOOLEAN      NOT NULL DEFAULT true
);
CREATE INDEX character_items_character_id_idx ON character_items (character_id);

-- Combat

CREATE TABLE encounters (
  id                   SERIAL PRIMARY KEY,
  campaign_id          INTEGER      NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name                 VARCHAR(100) NOT NULL,
  status               VARCHAR(10)  NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'ended')),
  round                SMALLINT     NOT NULL DEFAULT 1 CHECK (round >= 1),
  current_combatant_id INTEGER,                      -- linked to combatants further down
  created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  -- Changes whenever the fight does, so players know when to refresh.
  updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX encounters_campaign_id_idx ON encounters (campaign_id);
-- Only one fight can be running in a campaign at a time.
CREATE UNIQUE INDEX encounters_one_active_per_campaign ON encounters (campaign_id) WHERE status = 'active';
CREATE TRIGGER encounters_updated_at BEFORE UPDATE ON encounters
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE combatants (
  id           SERIAL PRIMARY KEY,
  encounter_id INTEGER      NOT NULL REFERENCES encounters(id) ON DELETE CASCADE,
  character_id INTEGER      REFERENCES characters(id) ON DELETE CASCADE,   -- either a player's character...
  monster_id   VARCHAR(255) REFERENCES rule_entries(id),                    -- ...or a monster
  name         VARCHAR(100) NOT NULL,                -- e.g. 'Goblin 2'
  initiative   SMALLINT     NOT NULL,
  hp_current   INTEGER      NOT NULL,
  hp_max       INTEGER      NOT NULL CHECK (hp_max >= 1),
  armor_class  SMALLINT     NOT NULL,
  hp_hidden    BOOLEAN      NOT NULL DEFAULT true,   -- hides a monster's exact HP from players
  CONSTRAINT combatants_character_or_monster CHECK (num_nonnulls(character_id, monster_id) = 1)
);
CREATE INDEX combatants_encounter_id_idx ON combatants (encounter_id);
CREATE INDEX combatants_character_id_idx ON combatants (character_id);

ALTER TABLE encounters
  ADD CONSTRAINT encounters_current_combatant_fkey
  FOREIGN KEY (current_combatant_id) REFERENCES combatants(id) ON DELETE SET NULL;

CREATE TABLE combatant_conditions (
  id               SERIAL PRIMARY KEY,
  combatant_id     INTEGER     NOT NULL REFERENCES combatants(id) ON DELETE CASCADE,
  name             VARCHAR(40) NOT NULL,             -- e.g. 'shaken'
  rounds_remaining SMALLINT    CHECK (rounds_remaining > 0)  -- empty means it lasts until removed
);
CREATE INDEX combatant_conditions_combatant_id_idx ON combatant_conditions (combatant_id);
