-- Nonlethal damage on a creature in a fight: a monster's own, or a copy of a character's (burn included) for the tracker.
ALTER TABLE combatants ADD COLUMN IF NOT EXISTS nonlethal INTEGER NOT NULL DEFAULT 0 CHECK (nonlethal >= 0);
