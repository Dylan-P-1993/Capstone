import { useEffect } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { useSiteConfig } from '../siteConfig.js';

/** Adds Google's ad script to the page once. */
function loadAdScript(client) {
  if (document.querySelector('script[data-adsense]')) return;
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.adsense = 'true';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  document.head.appendChild(script);
}

/** One ad along the bottom of the screen for free player accounts. Shows nothing until the ad keys are set. */
export default function AdBar() {
  const { user } = useAuth();
  const config = useSiteConfig();
  const ads = user?.accountType === 'player' ? config?.ads : null;

  useEffect(() => {
    if (!ads) return undefined;
    // Leaves room under the page so the ad never covers the last lines.
    document.body.classList.add('has-ad-bar');
    loadAdScript(ads.client);
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Google refuses a second fill of the same spot, which React's dev mode can ask for. Nothing to do.
    }
    return () => document.body.classList.remove('has-ad-bar');
  }, [ads]);

  if (!ads) return null;
  return (
    <aside className="ad-bar" aria-label="Advertisement">
      <span className="ad-label">Ad</span>
      <ins className="adsbygoogle" style={{ display: 'block' }} data-ad-client={ads.client} data-ad-slot={ads.slot}
        data-ad-format="horizontal" data-full-width-responsive="true" />
    </aside>
  );
}
