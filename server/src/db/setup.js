// Builds the database on a fresh host, so a deploy needs no manual steps. Turned on by SETUP_ON_START=true (see render.yaml).
import { pool } from './index.js';
import { migrate } from './migrate.js';
import { seedRules } from './seedRules.js';

const log = (message) => console.log(`[setup] ${message.trim()}`);

/** Runs a function with one database connection, then hands the connection back. */
async function withClient(fn) {
  const client = await pool.connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

/** Creates any missing tables. Quick, so it runs before the server starts. */
export const createTables = () => withClient((client) => migrate(client, log));

/** Loads the rules library if it's missing. Slow (about a minute), so it runs after the server starts. */
export const loadData = () => withClient((client) => seedRules(client, { log }));
