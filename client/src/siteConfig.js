import { useEffect, useState } from 'react';
import { api } from './api.js';

let pending;
/** Asks the server once what this site offers: the GM plan's price and the ad slot. Both are null when switched off. */
export function loadSiteConfig() {
  pending ??= api('/billing/config').catch(() => {
    // Try again next time, so a moment offline doesn't hide them for good.
    pending = undefined;
    return { plan: null, ads: null };
  });
  return pending;
}

/** The site's GM plan and ad settings, or null until they load. */
export function useSiteConfig() {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    let live = true;
    loadSiteConfig().then((c) => live && setConfig(c));
    return () => {
      live = false;
    };
  }, []);
  return config;
}
