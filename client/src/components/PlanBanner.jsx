import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useSiteConfig } from '../siteConfig.js';

const day = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

/** The GM's subscription, at the top of their book: a button to start it, or when it renews and a link to manage it. */
export default function PlanBanner() {
  const { user, refresh } = useAuth();
  const config = useSiteConfig();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const plan = user.plan;

  // Back from Stripe: check the new subscription straight away, then tidy the address.
  const back = new URLSearchParams(search).get('plan');
  useEffect(() => {
    if (!back) return;
    api('/billing/sync', { method: 'POST' }).catch(() => {}).finally(() => {
      refresh();
      navigate(pathname, { replace: true });
    });
  }, [back, pathname, navigate, refresh]);

  if (!config?.plan || !plan || plan.free) return null;

  // Sends the GM to Stripe's checkout or its page for managing the plan.
  const goTo = async (path) => {
    setBusy(true);
    setError('');
    try {
      const { url } = await api(path, { method: 'POST' });
      window.location.assign(url);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (plan.locked) {
    const start = plan.trialDays ? `Start your ${plan.trialDays}-day free trial` : `Subscribe for ${config.plan.price}`;
    return (
      <div className="plan-banner locked" role="status">
        <p>
          {plan.status ? 'Your GM plan has ended.' : 'Your GM plan isn’t running yet.'} Campaigns and encounters are
          read-only until it starts.{plan.trialDays ? ` After the trial it’s ${config.plan.price}; cancel any time.` : ''}
        </p>
        <button type="button" className="button small" disabled={busy || Boolean(back)} onClick={() => goTo('/billing/checkout')}>
          {back ? 'Checking your plan…' : start}
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  const when = plan.endsAt && day(plan.endsAt);
  const line = plan.cancels ? `Your GM plan is cancelled and stops ${when}.`
    : plan.status === 'trialing' ? `Free trial until ${when}, then ${config.plan.price}.`
    : plan.status === 'past_due' ? 'Your last payment didn’t go through. Please update your card.'
      : when ? `GM plan renews ${when}.` : 'GM plan active.';
  return (
    <div className={`plan-banner ${plan.status === 'past_due' ? 'locked' : ''}`}>
      <p>{line}</p>
      <button type="button" className="link-button" disabled={busy} onClick={() => goTo('/billing/portal')}>
        Manage plan
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
