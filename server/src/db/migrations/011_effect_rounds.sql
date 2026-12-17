-- How many rounds an effect has left. It counts down at the end of the character's turn in a running fight.
-- Null means it isn't counted in rounds (instant, permanent, or ended by hand).
ALTER TABLE character_effects ADD COLUMN rounds_left INTEGER CHECK (rounds_left > 0);
