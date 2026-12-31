import { useEffect, useState } from 'react';
import { useOnline, useSavedCopies } from '../offline/connection.js';

const when = (time) =>
  new Date(time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/**
 * Tells the user when they're offline or looking at a copy saved on this device, and when a newer version of the app
 * came in after the saved one opened (on a slow server the saved app opens first; see public/sw.js).
 */
export default function OfflineBanner() {
  const online = useOnline();
  const { usingSaved, savedAt } = useSavedCopies();
  const updated = useUpdated();
  if (updated && online) {
    return (
      <div className="offline-banner" role="status">
        A newer version of Grimoire is ready.{' '}
        <button type="button" className="link-button" onClick={() => window.location.reload()}>Reload to use it</button>
      </div>
    );
  }
  if (online && !usingSaved) return null;

  let message;
  if (!usingSaved) {
    message = 'You’re offline. Rules, sheets and campaigns you’ve opened on this device still work.';
  } else {
    const reason = online ? 'The server isn’t answering' : 'You’re offline';
    const saved = savedAt ? `saved ${when(savedAt)}` : 'saved on this device';
    message = `${reason}, so you’re seeing the copy ${saved}. Changes need a connection.`;
  }
  return (
    <div className="offline-banner" role="status">
      {message}
    </div>
  );
}

/** Whether the service worker said a newer version of the app came in. */
function useUpdated() {
  const [updated, setUpdated] = useState(false);
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const onMessage = (e) => { if (e.data?.type === 'grimoire-updated') setUpdated(true); };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);
  return updated;
}
