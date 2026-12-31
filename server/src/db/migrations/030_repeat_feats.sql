-- Some feats, like Extra Hex, can be taken more than once: each copy gets its own number.
ALTER TABLE character_feats ADD COLUMN IF NOT EXISTS copy SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE character_feats DROP CONSTRAINT IF EXISTS character_feats_pkey;
ALTER TABLE character_feats ADD PRIMARY KEY (character_id, feat_id, choice, copy);
