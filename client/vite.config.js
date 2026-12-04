import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the client runs on :5173 and forwards /api to the Express server on :3000,
// so the browser sees one origin and no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
    // The client imports the Pathfinder math from ../shared (the same code the server runs).
    fs: { allow: ['..'] },
  },
});
