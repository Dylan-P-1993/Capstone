-- Where a spell on a sheet comes from: empty for a pick from the class's own list, 'granted' for copies prepared of a
-- spell the character is given (a domain's, a patron's), or 'borrow:<pick>' for one picked from another class's list.
ALTER TABLE character_spells ADD COLUMN source VARCHAR(40);
-- A spell can be on a sheet at two levels, like a domain's that the class has at another level.
ALTER TABLE character_spells DROP CONSTRAINT character_spells_one_each;
ALTER TABLE character_spells ADD CONSTRAINT character_spells_one_each UNIQUE (character_id, class_id, spell_id, level);
