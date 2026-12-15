import app from './app.js';
import { createTables, loadData } from './db/setup.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 3000;
// On a new host the server sets up its own database (see render.yaml).
const setup = process.env.SETUP_ON_START === 'true';

if (setup) await createTables();

app.listen(PORT, () => {
  console.log(`Grimoire API listening on http://localhost:${PORT}`);
  if (setup) loadData().catch((err) => console.error('[setup] Loading data failed:', err.message));
});
