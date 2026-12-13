import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

/**
 * Checks a "?since=" address every few seconds while the tab is open, like the running fight.
 * accept() shows the result of your own action right away instead of waiting for the next check.
 */
export function usePoll(path, interval = 3000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const version = useRef(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (!path || busy.current) return;
    busy.current = true;
    try {
      const since = version.current ? `${path.includes('?') ? '&' : '?'}since=${encodeURIComponent(version.current)}` : '';
      const res = await api(path + since);
      if (!res.notModified) {
        version.current = res.version;
        setData(res);
      }
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      busy.current = false;
    }
  }, [path]);

  useEffect(() => {
    version.current = null;
    setData(null);
    refresh();
    // Skip checks while the tab is hidden, and check at once when it comes back.
    const timer = setInterval(() => !document.hidden && refresh(), interval);
    const onVisible = () => !document.hidden && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh, interval]);

  const accept = useCallback((res) => {
    if (!res?.encounter) return;
    version.current = res.encounter.version;
    setData({ encounter: res.encounter, version: res.encounter.version });
  }, []);

  return { data, error, refresh, accept };
}
