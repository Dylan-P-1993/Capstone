import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

/** Loads data from the API when a page opens, and again whenever the path changes. A null path loads nothing. */
export function useApi(path) {
  // Remembers which path the data came from, so a new page never shows the last page's data.
  const [result, setResult] = useState({ path: null, data: null, error: null });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    // Stop the old request if the user leaves the page before it finishes.
    if (path === null) {
      setResult({ path: null, data: null, error: null });
      return undefined;
    }
    const controller = new AbortController();
    // A reload keeps showing the last copy until the new one arrives, so the page doesn't flicker.
    setResult((r) => (r.path === path && !r.error ? r : { ...r, path: undefined }));
    api(path, { signal: controller.signal })
      .then((data) => setResult({ path, data, error: null }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ path, data: null, error: err });
      });
    return () => controller.abort();
  }, [path, tries]);

  const reload = useCallback(() => setTries((n) => n + 1), []);
  // Lets a page change its copy of the data after a save, without loading it again.
  const setData = useCallback((change) => setResult((r) => ({ ...r, data: change(r.data) })), []);

  const loading = result.path !== path;
  return { data: loading ? null : result.data, error: loading ? null : result.error, loading, setData, reload };
}
