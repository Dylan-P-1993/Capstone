-- Every account is a GM account or a player account, chosen when it's made.
-- Players can keep characters, and GMs can prepare encounters, before they're in any campaign.
-- Everyone can keep notes of their own that don't belong to a campaign.

ALTER TABLE users ADD COLUMN account_type VARCHAR(10) NOT NULL DEFAULT 'player'
  CHECK (account_type IN ('gm', 'player'));
-- Anyone who already runs a campaign becomes a GM account.
UPDATE users SET account_type = 'gm' WHERE id IN (SELECT gm_id FROM campaigns);
ALTER TABLE users ALTER COLUMN account_type DROP DEFAULT;

-- A character with no campaign belongs only to its player.
-- When a campaign is deleted, its characters go back to their players instead of being deleted.
ALTER TABLE characters ALTER COLUMN campaign_id DROP NOT NULL;
ALTER TABLE characters DROP CONSTRAINT characters_campaign_id_fkey;
ALTER TABLE characters ADD CONSTRAINT characters_campaign_id_fkey
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL;

-- Encounters now always know which GM made them, so they can be prepared without a campaign.
ALTER TABLE encounters ADD COLUMN gm_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
UPDATE encounters e SET gm_id = c.gm_id FROM campaigns c WHERE c.id = e.campaign_id;
ALTER TABLE encounters ALTER COLUMN gm_id SET NOT NULL;
ALTER TABLE encounters ALTER COLUMN campaign_id DROP NOT NULL;
CREATE INDEX encounters_gm_id_idx ON encounters (gm_id);
-- Only an encounter in a campaign can be running.
ALTER TABLE encounters ADD CONSTRAINT encounters_active_needs_campaign
  CHECK (status <> 'active' OR campaign_id IS NOT NULL);

-- A note with no campaign is a personal note.
ALTER TABLE notes ALTER COLUMN campaign_id DROP NOT NULL;
CREATE INDEX notes_user_id_idx ON notes (user_id);
