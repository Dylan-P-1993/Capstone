-- Homebrew rules a GM makes (creatures for now) live in the rules library with their maker as owner. Nobody else sees them.
ALTER TABLE rule_entries ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS rule_entries_owner_idx ON rule_entries (owner_id) WHERE owner_id IS NOT NULL;
