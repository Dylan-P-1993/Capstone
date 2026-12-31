-- Traits added by hand, like a GM's campaign trait or a gift from the story: bonuses, class skills and bonus feats.
-- [{ name, note, bonuses: [{ stat, type, value }], classSkills: [skill], bonusFeats }], see shared/pf1e/customTraits.js.
ALTER TABLE characters ADD COLUMN custom_traits JSONB NOT NULL DEFAULT '[]';
