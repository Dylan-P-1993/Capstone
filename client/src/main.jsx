import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext.jsx';
import App from './App.jsx';
import './styles.css';
import { watchForErrors } from './errorReports.js';

// Only the built app reports, so mistakes made while developing don't fill the log.
if (import.meta.env.PROD) watchForErrors();

// After an update, a page left open asks for old files that are gone; reloading fetches the new ones (once a minute at most).
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('grimoire.reloadedAt')) || 0;
  if (Date.now() - last < 60000) return;
  e.preventDefault();
  sessionStorage.setItem('grimoire.reloadedAt', String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

// Keeps the app on the device so it opens offline. Only in the built app, so it never gets in the way of development.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
