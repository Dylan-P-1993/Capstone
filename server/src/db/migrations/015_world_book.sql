-- The campaign's world book: GM-made tabs of pages (towns, people, shops and anything else), each page made of text blocks.
-- Players only see pages and blocks the GM has shown them.

-- An NPC the GM built with the character creator. NPCs belong to a campaign's world book, not its party,
-- so they have no campaign_id and never join fights or level-ups by themselves.
ALTER TABLE characters ADD COLUMN npc_of INTEGER REFERENCES campaigns(id) ON DELETE CASCADE;

CREATE TABLE world_tabs (
  id           SERIAL       PRIMARY KEY,
  campaign_id  INTEGER      NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name         VARCHAR(40)  NOT NULL,
  position     INTEGER      NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX world_tabs_campaign ON world_tabs (campaign_id);

CREATE TABLE world_pages (
  id            SERIAL        PRIMARY KEY,
  campaign_id   INTEGER       NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  tab_id        INTEGER       NOT NULL REFERENCES world_tabs(id) ON DELETE CASCADE,
  title         VARCHAR(120)  NOT NULL,
  kind          VARCHAR(10)   NOT NULL DEFAULT 'page' CHECK (kind IN ('page', 'town', 'npc', 'shop')),
  visible       BOOLEAN       NOT NULL DEFAULT false,
  position      INTEGER       NOT NULL DEFAULT 0,
  character_id  INTEGER       REFERENCES characters(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX world_pages_campaign ON world_pages (campaign_id);
CREATE INDEX world_pages_tab ON world_pages (tab_id);
CREATE TRIGGER world_pages_updated_at BEFORE UPDATE ON world_pages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A page's text, in blocks the GM can show or hide one at a time.
CREATE TABLE world_blocks (
  id        SERIAL        PRIMARY KEY,
  page_id   INTEGER       NOT NULL REFERENCES world_pages(id) ON DELETE CASCADE,
  heading   VARCHAR(120)  NOT NULL DEFAULT '',
  body      TEXT          NOT NULL DEFAULT '',
  visible   BOOLEAN       NOT NULL DEFAULT true,
  position  INTEGER       NOT NULL DEFAULT 0
);
CREATE INDEX world_blocks_page ON world_blocks (page_id);

-- How two pages are related, read as "from label to", like "Ameiko owns The Rusty Dragon".
CREATE TABLE world_links (
  id         SERIAL       PRIMARY KEY,
  from_page  INTEGER      NOT NULL REFERENCES world_pages(id) ON DELETE CASCADE,
  to_page    INTEGER      NOT NULL REFERENCES world_pages(id) ON DELETE CASCADE,
  label      VARCHAR(60)  NOT NULL DEFAULT '',
  CHECK (from_page <> to_page),
  UNIQUE (from_page, to_page)
);
CREATE INDEX world_links_to ON world_links (to_page);

-- What a shop sells. item is the whole item, as shared/pf1e/homebrew.js describes it. stock null means it never runs out.
CREATE TABLE shop_items (
  id        SERIAL   PRIMARY KEY,
  page_id   INTEGER  NOT NULL REFERENCES world_pages(id) ON DELETE CASCADE,
  item      JSONB    NOT NULL,
  price_cp  INTEGER  NOT NULL CHECK (price_cp BETWEEN 0 AND 100000000),
  stock     INTEGER  CHECK (stock BETWEEN 0 AND 9999),
  position  INTEGER  NOT NULL DEFAULT 0
);
CREATE INDEX shop_items_page ON shop_items (page_id);

-- Every purchase, so the GM can see who bought what.
CREATE TABLE shop_sales (
  id              SERIAL        PRIMARY KEY,
  page_id         INTEGER       NOT NULL REFERENCES world_pages(id) ON DELETE CASCADE,
  character_id    INTEGER       REFERENCES characters(id) ON DELETE SET NULL,
  character_name  VARCHAR(100)  NOT NULL,
  item_name       VARCHAR(100)  NOT NULL,
  quantity        INTEGER       NOT NULL,
  total_cp        INTEGER       NOT NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX shop_sales_page ON shop_sales (page_id);
