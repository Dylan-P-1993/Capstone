-- Stops two accounts from having the same username in different capitals, like "Aria" and "aria".
CREATE UNIQUE INDEX users_username_lower_key ON users (lower(username));
