-- Deletes the three demo accounts, whose shared password was public. Real accounts aren't touched.
-- Their campaign, characters, notes and fights go with them. Anyone else's characters in the demo campaign go back to their players.
DELETE FROM users
WHERE (lower(username), email) IN (('gm_demo', 'gm@example.com'), ('aria', 'aria@example.com'), ('corwin', 'corwin@example.com'));
