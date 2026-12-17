-- Combatants join a fight without initiative; the GM rolls everyone's at once with Roll initiative.
ALTER TABLE combatants ALTER COLUMN initiative DROP NOT NULL;
