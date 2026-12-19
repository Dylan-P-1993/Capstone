-- Dungeon maps the GM draws for a campaign. data holds the floor squares, the things in the rooms and the revealed squares.
CREATE TABLE dungeon_maps (
  id           SERIAL       PRIMARY KEY,
  campaign_id  INTEGER      NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name         TEXT         NOT NULL,
  data         JSONB        NOT NULL DEFAULT '{"floor": [], "features": [], "revealed": []}',
  shown        BOOLEAN      NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX dungeon_maps_campaign ON dungeon_maps (campaign_id);
-- Players see one map at a time.
CREATE UNIQUE INDEX dungeon_maps_one_shown ON dungeon_maps (campaign_id) WHERE shown;

CREATE TRIGGER dungeon_maps_updated_at BEFORE UPDATE ON dungeon_maps
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
