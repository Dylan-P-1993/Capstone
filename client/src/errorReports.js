// Sends crashes in the browser to the server, so they show up in its log instead of going unseen.
let sent = 0;

export function report(message, stack) {
  // A few per page is enough to find the problem.
  if (++sent > 5 || !message) return;
  const body = JSON.stringify({ message: String(message), stack: String(stack ?? ''), page: location.pathname });
  fetch('/api/client-errors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}

/** Starts listening for errors nothing else caught. */
export function watchForErrors() {
  window.addEventListener('error', (e) => report(e.message, e.error?.stack));
  window.addEventListener('unhandledrejection', (e) => report(e.reason?.message ?? e.reason, e.reason?.stack));
}
