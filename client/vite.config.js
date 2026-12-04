import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During development, send /api requests to the Express server.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
    // Let the client import code from the shared folder.
    fs: { allow: ['..'] },
  },
});
