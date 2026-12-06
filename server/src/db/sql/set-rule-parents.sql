-- Links entries to their parent entry, like a feat to its rulebook section.
-- Skips any parent that isn't in the library.
UPDATE rule_entries AS r
SET parent_id = v.parent
FROM json_to_recordset($1::json) AS v(id TEXT, parent TEXT)
WHERE r.id = v.id
  AND EXISTS (SELECT 1 FROM rule_entries p WHERE p.id = v.parent);
