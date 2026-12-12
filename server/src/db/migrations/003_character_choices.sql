-- Choices that change a character's numbers: favored class, race skill picks and weapon training groups.
ALTER TABLE characters ADD COLUMN choices JSONB NOT NULL DEFAULT '{}';

-- Some feats need a choice, like which skill Skill Focus is for. The same feat can be taken again with a different choice.
ALTER TABLE character_feats ADD COLUMN choice VARCHAR(60) NOT NULL DEFAULT '';
ALTER TABLE character_feats DROP CONSTRAINT character_feats_pkey;
ALTER TABLE character_feats ADD PRIMARY KEY (character_id, feat_id, choice);
