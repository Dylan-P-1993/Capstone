-- A magic weapon's, armor's or shield's special abilities (flaming, keen, fortification...), by key (see specialAbilities.js).
ALTER TABLE character_items ADD COLUMN IF NOT EXISTS special JSONB NOT NULL DEFAULT '[]';
