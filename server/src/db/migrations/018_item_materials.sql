-- What a weapon, armor or shield is made of, like adamantine or mithral (see shared/pf1e/materials.js).
ALTER TABLE character_items ADD COLUMN material VARCHAR(20);
