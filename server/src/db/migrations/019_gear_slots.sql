-- Where gear goes on the body (see shared/pf1e/slots.js): slot is what an item fits, like 'ring' or 'head';
-- worn_at is where it's worn right now, like 'ring2' or 'main-hand', or NULL when it's only carried.
ALTER TABLE character_items ADD COLUMN slot VARCHAR(20);
ALTER TABLE character_items ADD COLUMN worn_at VARCHAR(20);

-- Armor and shields already worn go in their places. Other worn items are placed when the sheet next loads.
UPDATE character_items SET worn_at = 'armor' WHERE category = 'armor' AND equipped;
UPDATE character_items SET worn_at = 'off-hand' WHERE category = 'shield' AND equipped;
