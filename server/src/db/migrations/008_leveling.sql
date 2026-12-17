-- How a campaign's characters gain levels, chosen by the GM: milestones or experience points (at the Core Rulebook's
-- slow, medium or fast speed), and whether players can level up on their own or wait for the GM.
ALTER TABLE campaigns
  ADD COLUMN advancement VARCHAR(10) NOT NULL DEFAULT 'milestone' CHECK (advancement IN ('milestone', 'xp')),
  ADD COLUMN xp_speed VARCHAR(6) NOT NULL DEFAULT 'medium' CHECK (xp_speed IN ('slow', 'medium', 'fast')),
  ADD COLUMN players_level_up BOOLEAN NOT NULL DEFAULT true;

-- A character's experience points, and levels the GM has handed out that the player hasn't taken yet.
ALTER TABLE characters
  ADD COLUMN xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  ADD COLUMN levels_ready SMALLINT NOT NULL DEFAULT 0 CHECK (levels_ready >= 0);
