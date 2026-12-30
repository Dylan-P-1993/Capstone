import app from './app.js';
import { createTables, loadData } from './db/setup.js';
import { pool } from './db/index.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 3000;
// On a new host the server sets up its own database (see render.yaml).
const setup = process.env.SETUP_ON_START === 'true';

if (setup) await createTables();

const server = app.listen(PORT, () => {
  console.log(`Grimoire API listening on http://localhost:${PORT}`);
  if (setup) loadData().catch((err) => console.error('[setup] Loading data failed:', err.message));
});

// Render stops the old server with SIGTERM on every deploy: finish the requests already in, then close the database.
process.on('SIGTERM', () => {
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(0), 10000).unref();
});
