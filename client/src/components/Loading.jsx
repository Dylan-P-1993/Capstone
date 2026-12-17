import { useEffect, useState } from 'react';

// Fast pages load before this, so they never flash a loading message.
const SHOW_AFTER_MS = 250;

/** Shown while a page is waiting for data. */
export default function Loading({ label = 'Turning pages…' }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="loading" role="status">
      {shown && (
        <>
          <span className="loading-quill" aria-hidden="true">✒</span> {label}
        </>
      )}
    </div>
  );
}

/** Shows an error message, with an optional Try again button. */
export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="error-note" role="alert">
      {error.message || String(error)}
      {onRetry && (
        <button type="button" className="link-button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
