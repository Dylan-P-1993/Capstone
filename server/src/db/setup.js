// Builds the database on a fresh host, so a deploy needs no manual steps. Turned on by SETUP_ON_START=true (see render.yaml).
import { pool } from './index.js';
import { migrate } from './migrate.js';
import { seedArchetypes, seedClassOptions, seedExtras, seedRules } from './seedRules.js';
import { forgetClasses } from '../lib/characterBuild.js';
import { addSpellLevels } from './spellLists.js';
import { forgetSpellNames } from '../lib/spiritMagic.js';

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

/** Loads the rules library if it's missing, then the extra class options and archetypes. Slow the first time, so it runs after the server starts. */
export const loadData = () => withClient(async (client) => {
  await seedRules(client, { log });
  await seedExtras(client, { log });
  await seedClassOptions(client, { log });
  await seedArchetypes(client, { log });
  await addSpellLevels(client, { log });
  // A request may have read the classes before the archetypes were in.
  forgetClasses();
  forgetSpellNames();
});
