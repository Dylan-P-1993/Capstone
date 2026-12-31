// Run with: node src/db/cli.js migrate, seed or reset
// seed loads the rules library (skipped if it's already there), then the extra class options and archetypes.
// reset deletes every table and rebuilds the database from scratch.
import { pool } from './index.js';
import { migrate } from './migrate.js';
import { seedArchetypes, seedClassOptions, seedExtras, seedRules } from './seedRules.js';
import { addSpellLevels } from './spellLists.js';

const command = process.argv[2];
const commands = {
  migrate: (client) => migrate(client),
  seed: async (client) => {
    await seedRules(client);
    await seedExtras(client);
    await seedClassOptions(client);
    await seedArchetypes(client);
    await addSpellLevels(client);
  },
  reset: async (client) => {
    if (process.env.NODE_ENV === 'production') throw new Error('Refusing to reset a production database');
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    console.log('Dropped all tables');
    await migrate(client);
    await seedRules(client);
    await seedExtras(client);
    await seedClassOptions(client);
    await seedArchetypes(client);
    await addSpellLevels(client);
  },
};

if (!commands[command]) {
  console.error('Usage: node src/db/cli.js migrate | seed | reset');
  process.exit(1);
}

const client = await pool.connect();
try {
  await commands[command](client);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
