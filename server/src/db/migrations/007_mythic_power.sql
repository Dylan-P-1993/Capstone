-- How many uses of mythic power a character has spent today. The rest of the mythic build lives in characters.choices.
ALTER TABLE characters ADD COLUMN mythic_power_used SMALLINT NOT NULL DEFAULT 0 CHECK (mythic_power_used >= 0);
