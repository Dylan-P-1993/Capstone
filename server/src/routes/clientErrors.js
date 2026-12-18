import { Router } from 'express';

const router = Router();
// At most this many reports a minute, so a broken page in a loop can't flood the log.
const PER_MINUTE = 30;
let minute = 0;
let count = 0;
const clip = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

// POST /api/client-errors  { message, stack, page }  ->  204
// Browsers send crashes here, and they show up in the server log (Render's Logs page) to fix.
router.post('/', (req, res) => {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    minute = now;
    count = 0;
  }
  if (++count <= PER_MINUTE) {
    const { message, stack, page } = req.body ?? {};
    console.error(`[browser error] ${clip(page, 200)}: ${clip(message, 500)}\n${clip(stack, 2000)}`);
  }
  res.status(204).end();
});

export default router;
