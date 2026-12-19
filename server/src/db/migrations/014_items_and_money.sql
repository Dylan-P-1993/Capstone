-- Money on character sheets, homebrew items the GM makes, and items that need identifying.

-- Money a character carries, in copper pieces (100 cp = 1 gp).
ALTER TABLE characters ADD COLUMN purse_cp INTEGER NOT NULL DEFAULT 0 CHECK (purse_cp BETWEEN 0 AND 1000000000);

-- Homebrew items work like core ones: their own description, bonuses while worn, and how they're used.
-- An unidentified item shows players only unknown_name until the GM identifies it.
ALTER TABLE character_items
  ADD COLUMN description  VARCHAR(2000) NOT NULL DEFAULT '',
  ADD COLUMN bonuses      JSONB         NOT NULL DEFAULT '[]',
  ADD COLUMN custom_use   JSONB,
  ADD COLUMN identified   BOOLEAN       NOT NULL DEFAULT true,
  ADD COLUMN unknown_name VARCHAR(100)  NOT NULL DEFAULT '';

-- The GM's own items for one campaign, to hand out as loot or stock in shops. item is checked by shared/pf1e/homebrew.js.
CREATE TABLE campaign_items (
  id           SERIAL        PRIMARY KEY,
  campaign_id  INTEGER       NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  item         JSONB         NOT NULL,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX campaign_items_campaign ON campaign_items (campaign_id);
CREATE TRIGGER campaign_items_updated_at BEFORE UPDATE ON campaign_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
