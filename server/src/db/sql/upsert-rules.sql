-- Adds or updates a batch of rules entries, sent in as one JSON list.
-- Used for the extra archetypes, so fixes to that file reach a library that's already loaded.
INSERT INTO rule_entries
  (id, game_system, kind, subtype, name, source_book, license_id, attribution, summary, body_html, tags, data)
SELECT
  e->>'id',
  e->>'system',
  e->>'kind',
  left(e->>'subtype', 60),
  left(e->>'name', 200),
  e#>>'{source,book}',
  e#>>'{license,id}',
  e#>>'{license,attribution}',
  e->>'summary',
  e->>'bodyHtml',
  ARRAY(SELECT json_array_elements_text(e->'tags')),
  coalesce((e->'data')::jsonb, '{}'::jsonb)
FROM json_array_elements($1::json) AS e
ON CONFLICT (id) DO UPDATE SET
  kind = EXCLUDED.kind,
  name = EXCLUDED.name,
  source_book = EXCLUDED.source_book,
  license_id = EXCLUDED.license_id,
  attribution = EXCLUDED.attribution,
  summary = EXCLUDED.summary,
  body_html = EXCLUDED.body_html,
  tags = EXCLUDED.tags,
  data = EXCLUDED.data;
