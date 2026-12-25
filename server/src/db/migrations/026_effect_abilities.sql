-- An ability switched on in play (rage, smite, Power Attack): which one, what it spends each round, what happens when it
-- ends, its extra damage dice and temporary hit points. Null for spells and potions.
ALTER TABLE character_effects ADD COLUMN IF NOT EXISTS ability JSONB;
