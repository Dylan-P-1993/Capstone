-- Which version of each extra rules file is loaded, so a restart only reloads files that changed.
CREATE TABLE IF NOT EXISTS seed_versions (
  file       TEXT PRIMARY KEY,
  hash       TEXT NOT NULL,
  loaded_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
