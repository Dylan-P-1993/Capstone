import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import Loading from '../components/Loading.jsx';
import { useRulesBase } from '../hooks/useRulesBase.js';

/**
 * Opens the rules entry for something named on a sheet, like a skill, a condition or a class feature.
 * "View" opens this in a new tab. If nothing has that name, it searches the library for it instead.
 */
export default function RuleFinder() {
  const [params] = useSearchParams();
  const base = useRulesBase();
  const [found, setFound] = useState(null);
  const query = params.toString();
  useEffect(() => {
    let live = true;
    // With nothing to find, just open the library.
    if (!params.get('name')) {
      setFound(base);
      return undefined;
    }
    api(`/rules/find?${query}`)
      .then((r) => live && setFound(`${base}/entry/${r.id}${r.anchor ? `#${r.anchor}` : ''}`))
      .catch(() => live && setFound(`${base}?q=${encodeURIComponent(new URLSearchParams(query).get('name') || '')}`));
    return () => {
      live = false;
    };
  }, [query, base, params]);
  return found ? <Navigate to={found} replace /> : <Loading label="Finding that in the rules…" />;
}
