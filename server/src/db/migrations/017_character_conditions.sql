-- A character's conditions now belong to the character, so they last between fights (fatigued after a forced march,
-- sickened from poison). Monsters keep theirs on their place in the fight. rounds_remaining null means until removed.
CREATE TABLE character_conditions (
  id                SERIAL       PRIMARY KEY,
  character_id      INTEGER      NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  name              VARCHAR(40)  NOT NULL,
  rounds_remaining  INTEGER      CHECK (rounds_remaining > 0),
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX character_conditions_character ON character_conditions (character_id);

-- Characters in a running fight bring the conditions they have now.
INSERT INTO character_conditions (character_id, name, rounds_remaining)
SELECT c.character_id, k.name, k.rounds_remaining
FROM combatant_conditions k
JOIN combatants c ON c.id = k.combatant_id
JOIN encounters e ON e.id = c.encounter_id AND e.status = 'active'
WHERE c.character_id IS NOT NULL;

DELETE FROM combatant_conditions WHERE combatant_id IN (SELECT id FROM combatants WHERE character_id IS NOT NULL);
