import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

// Each class's choices, kept while the app is open: they're big and never change.
const saved = new Map();

/**
 * Loads the choices (bloodlines, orders, rage powers) of the classes listed, and returns classesById with each of
 * those classes carrying them as optionGroups, the way the server's sheet math sees them.
 */
export function useClassOptions(classesById, ids) {
  const key = [...new Set(ids.filter(Boolean))].sort().join(',');
  const [, setLoaded] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    const missing = key.split(',').filter((id) => id && !saved.has(id));
    if (!missing.length) return undefined;
    const controller = new AbortController();
    api(`/rules/class-options?ids=${encodeURIComponent(missing.join(','))}`, { signal: controller.signal })
      .then((data) => {
        // A class with no choices is remembered too, so it isn't asked for again.
        for (const id of missing) saved.set(id, data[id] || null);
        setLoaded((n) => n + 1);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      });
    return () => controller.abort();
  }, [key]);

  const loading = key.split(',').some((id) => id && !saved.has(id));
  const withOptions = useMemo(() => {
    const out = { ...classesById };
    for (const id of key.split(',')) if (saved.get(id) && out[id]) out[id] = { ...out[id], optionGroups: saved.get(id) };
    return out;
    // loading flips when new choices arrive, which is when this needs working out again.
  }, [classesById, key, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  return { classesById: withOptions, loading, error };
}
