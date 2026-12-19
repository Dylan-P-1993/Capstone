-- Deals in shops: sales on one item or the whole shop, discounts for particular characters, and haggling.

-- A sale on the whole shop, in percent off. haggle is { skill, dc, pct } while haggling is allowed, or null.
ALTER TABLE world_pages
  ADD COLUMN shop_discount SMALLINT NOT NULL DEFAULT 0 CHECK (shop_discount BETWEEN 0 AND 80),
  ADD COLUMN haggle JSONB;

-- A sale on one item, in percent off.
ALTER TABLE shop_items ADD COLUMN discount SMALLINT NOT NULL DEFAULT 0 CHECK (discount BETWEEN 0 AND 80);

-- A discount for one character at one shop. A permanent one lasts; otherwise it's used up on their next purchase there.
CREATE TABLE shop_customers (
  page_id       INTEGER   NOT NULL REFERENCES world_pages(id) ON DELETE CASCADE,
  character_id  INTEGER   NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  discount      SMALLINT  NOT NULL CHECK (discount BETWEEN 5 AND 80),
  permanent     BOOLEAN   NOT NULL DEFAULT false,
  PRIMARY KEY (page_id, character_id)
);

-- Each character gets one try at haggling over each item, until the GM lets everyone try again.
-- A won haggle takes pct off their next purchase of that item, then it's used.
CREATE TABLE shop_haggles (
  stock_id      INTEGER      NOT NULL REFERENCES shop_items(id) ON DELETE CASCADE,
  character_id  INTEGER      NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  skill         VARCHAR(40)  NOT NULL,
  roll          SMALLINT     NOT NULL,
  total         SMALLINT     NOT NULL,
  dc            SMALLINT     NOT NULL,
  success       BOOLEAN      NOT NULL,
  pct           SMALLINT     NOT NULL,
  used          BOOLEAN      NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (stock_id, character_id)
);

-- How much was taken off each sale, in percent.
ALTER TABLE shop_sales ADD COLUMN discount SMALLINT NOT NULL DEFAULT 0;
