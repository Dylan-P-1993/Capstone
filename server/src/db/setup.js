// Builds the database on a fresh host, so a deploy needs no manual steps. Turned on by SETUP_ON_START=true (see render.yaml).
import { pool } from './index.js';
import { migrate } from './migrate.js';
import { seedRules } from './seedRules.js';
import { seed } from './seed.js';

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

/**
 * Loads the rules library if it's missing, then the demo campaign if nobody has signed up yet.
 * Slow (about a minute), so it runs after the server starts. Never touches a database that has real users.
 */
export const loadData = () =>
  withClient(async (client) => {
    await seedRules(client, { log });
    const { rows } = await client.query('SELECT count(*)::int AS n FROM users');
    if (rows[0].n > 0) return log('Users already exist, so the demo data was skipped');
    await seed(client, log);
  });
