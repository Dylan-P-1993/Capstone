import { useOnline, useSavedCopies } from '../offline/connection.js';

const when = (time) =>
  new Date(time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Tells the user when they're offline or looking at a copy saved on this device. */
export default function OfflineBanner() {
  const online = useOnline();
  const { usingSaved, savedAt } = useSavedCopies();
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
