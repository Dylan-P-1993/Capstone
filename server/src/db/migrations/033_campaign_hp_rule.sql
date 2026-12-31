-- The campaign's rule for hit points after 1st level, set by the GM: each player picks, the average, or the full die.
ALTER TABLE campaigns ADD COLUMN hp_method VARCHAR(7) NOT NULL DEFAULT 'player' CHECK (hp_method IN ('player', 'average', 'max'));
