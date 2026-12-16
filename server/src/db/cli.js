// Run with: node src/db/cli.js migrate, seed or reset
// seed loads the rules library (skipped if it's already there).
// reset deletes every table and rebuilds the database from scratch.
import { pool } from './index.js';
import { migrate } from './migrate.js';
import { seedRules } from './seedRules.js';

const command = process.argv[2];
const commands = {
  migrate: (client) => migrate(client),
  seed: (client) => seedRules(client),
  reset: async (client) => {
    if (process.env.NODE_ENV === 'production') throw new Error('Refusing to reset a production database');
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    console.log('Dropped all tables');
    await migrate(client);
    await seedRules(client);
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
