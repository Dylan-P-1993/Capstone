import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Book, { Spread } from '../components/Book.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { useSiteConfig } from '../siteConfig.js';

const UPDATED = 'December 18, 2026';
const TABS = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
];

/** How to reach the people who run Grimoire, once SUPPORT_EMAIL is set on the server. */
function Contact() {
  const contact = useSiteConfig()?.contact;
  if (!contact) return <p>Questions about this page can be sent to the people who run Grimoire.</p>;
  return <p>Questions, or a request about your information? Email <a href={`mailto:${contact}`}>{contact}</a>.</p>;
}

/** Who runs Grimoire, once OPERATOR_NAME is set on the server. */
function WhoRuns() {
  const operator = useSiteConfig()?.operator;
  return operator ? <p>Grimoire is run by {operator}.</p> : null;
}

/** What Grimoire collects, who it shares it with, and how to delete it. */
export function PrivacyPage() {
  return (
    <Book title="Grimoire" subtitle="Privacy policy" tabs={TABS} turnKey="privacy">
      <Spread
        className="legal"
        left={
          <>
            <p className="eyebrow">Last updated {UPDATED}</p>
            <h1 className="title small">Privacy policy</h1>
            <WhoRuns />
            <h2>In short</h2>
            <ul>
              <li>We keep what you give us: your username, email, characters, notes, campaigns and encounters.</li>
              <li>Your password is stored scrambled, so nobody can read it, us included.</li>
              <li>GM payments go through Stripe. We never see or store your card number.</li>
              <li>Free player accounts show Google ads, which use cookies.</li>
              <li>We don’t sell your information.</li>
              <li>You can delete your account, and everything in it, at any time.</li>
            </ul>
            <DeleteAccount />
            <Contact />
          </>
        }
        right={
          <>
            <h2>What we collect</h2>
            <ul>
              <li><strong>Your account:</strong> username, email address, account type, and your password as a one-way hash.</li>
              <li><strong>What you make:</strong> characters, notes, bookmarks, campaigns, encounters and dice rolls made in a fight.</li>
              <li><strong>GM plans:</strong> your Stripe customer id, whether your plan is running, and when it renews. Stripe handles the card itself.</li>
              <li><strong>Server logs:</strong> our host keeps ordinary request logs, which can include your IP address, to keep the site running. If a page crashes, your browser sends us the error and the page’s address so we can fix it.</li>
              <li><strong>Visit counts:</strong> we may count visits with Cloudflare Web Analytics, which doesn’t use cookies or follow you to other sites.</li>
            </ul>

            <h2>What’s saved on your device</h2>
            <p>
              Your browser keeps your login, and copies of rules and character sheets so they open without a connection.
              Logging out removes them.
            </p>

            <h2>Ads</h2>
            <p>
              Player accounts see ads from Google AdSense. Google and its partners use cookies to show ads based on your
              visits to this and other websites. You can turn off personalised ads in{' '}
              <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">Google’s Ad Settings</a>, and read{' '}
              <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">how Google uses
              information from sites that use its services</a>. GM accounts don’t see ads.
            </p>

            <h2>Who else handles your information</h2>
            <ul>
              <li><strong>Render</strong> hosts the site and its database.</li>
              <li><strong>Stripe</strong> takes GM payments.</li>
              <li><strong>Google</strong> serves the ads and the page fonts.</li>
              <li><strong>Cloudflare</strong> counts visits, if we turn that on.</li>
              <li><strong>Resend</strong> sends password reset emails.</li>
            </ul>
            <p>They only get what they need to do that job. We may also share information if the law requires it.</p>

            <h2>How long we keep it</h2>
            <p>
              Until you delete your account. Deleting it removes your account, characters, notes and bookmarks, and the
              campaigns and encounters you run. Players in a deleted campaign keep their own characters. Our host’s backups
              can hold a copy for a short time afterwards, and Stripe keeps payment records as the law requires.
            </p>

            <h2>Your rights</h2>
            <p>
              Depending on where you live, you may have the right to see, correct, download or delete your information, and
              to object to how it’s used. Ask us using the contact on this page and we’ll answer within 30 days.
            </p>

            <h2>Children</h2>
            <p>
              Grimoire isn’t meant for children under 13, and we don’t knowingly collect their information. If you think a
              child has made an account, contact us and we’ll delete it.
            </p>

            <h2>Changes</h2>
            <p>If this policy changes, we’ll update the date at the top, and tell you in the app if the change is important.</p>
          </>
        }
      />
    </Book>
  );
}

/** Deletes the logged-in account after the password is typed again. */
function DeleteAccount() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const remove = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/auth/me', { method: 'DELETE', body: { password } });
      logout();
      navigate('/', { state: { notice: 'Your account and everything in it has been deleted.' } });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <section className="danger-zone" aria-label="Delete account">
        <button type="button" className="link-button" onClick={() => setOpen(true)}>Delete my account</button>
      </section>
    );
  }
  return (
    <form className="danger-zone" onSubmit={remove}>
      <h2>Delete your account</h2>
      <p>
        This deletes {user.username} and everything in it for good
        {user.accountType === 'gm' ? ', including your campaigns and encounters, and stops your GM plan' : ''}. It can’t be undone.
      </p>
      <PasswordInput label="Type your password to confirm" value={password} onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password" required />
      {error && <p className="error">{error}</p>}
      <div className="button-row">
        <button type="submit" className="button" disabled={busy}>{busy ? 'Deleting…' : 'Delete forever'}</button>
        <button type="button" className="button ghost" onClick={() => setOpen(false)}>Keep my account</button>
      </div>
    </form>
  );
}

/** The rules for using Grimoire and paying for a GM plan. */
export function TermsPage() {
  const config = useSiteConfig();
  const plan = config?.plan;
  const region = config?.region;
  const price = plan?.price ?? '$4.99 a month';
  return (
    <Book title="Grimoire" subtitle="Terms of service" tabs={TABS} turnKey="terms">
      <Spread
        className="legal"
        left={
          <>
            <p className="eyebrow">Last updated {UPDATED}</p>
            <h1 className="title small">Terms of service</h1>
            <p>By making an account or using Grimoire, you agree to these terms. If you don’t agree, please don’t use it.</p>
            <WhoRuns />

            <h2>Your account</h2>
            <ul>
              <li>You must be at least 13 years old.</li>
              <li>Keep your password to yourself. You’re responsible for what happens on your account.</li>
              <li>Use an email address you can read, so you can reset your password.</li>
            </ul>

            <h2>GM plans</h2>
            <ul>
              <li>A GM plan costs {price}. Prices may not include tax.</li>
              <li>Each GM account gets one {plan?.trialDays || 7}-day free trial. You add a card when it starts.</li>
              <li>After the trial, your card is charged every month until you cancel.</li>
              <li>Cancel any time with “Manage plan” in your book. You keep the plan until the end of the time you’ve paid for.</li>
              <li>We don’t refund partly used months, except where the law says we must.</li>
              <li>If the price changes, we’ll email you at least 30 days before it applies to you.</li>
            </ul>

            <h2>Player accounts</h2>
            <p>Player accounts are free and show ads.</p>
            <Contact />
          </>
        }
        right={
          <>
            <h2>What you make</h2>
            <p>
              Your characters, notes and campaigns are yours. You let us store them and show them to the people you share
              them with, like the players in your campaign, so the app can work. Don’t put anything unlawful or abusive in
              them.
            </p>

            <h2>Fair use</h2>
            <p>
              Don’t try to break into accounts, overload the site, copy the rules library in bulk with scripts, or harass
              other people. We may suspend accounts that do.
            </p>

            <h2>The rules library</h2>
            <p>
              The Pathfinder Roleplaying Game rules in Grimoire are Open Game Content, used under the Open Game License 1.0a.
              Each rule shows its copyright notice. Grimoire is not published, endorsed or approved by Paizo Inc.
              “Pathfinder” is a trademark of Paizo Inc.
            </p>

            <h2>No guarantees</h2>
            <p>
              Grimoire is provided as it is. We work to keep it running and correct, but it may sometimes be down, and a rule
              or calculation may be wrong. Check anything that matters against the books.
            </p>

            <h2>Limits on our liability</h2>
            <p>
              As far as the law allows, we aren’t responsible for indirect losses, like lost data or a game that went badly,
              and our total responsibility to you is no more than what you paid us in the last 12 months.
            </p>

            <h2>Ending</h2>
            <p>
              You can delete your account any time on the <Link to="/privacy">privacy page</Link>. If we ever shut Grimoire
              down, we’ll give at least 30 days’ notice and refund any time you’ve paid for but can’t use.
            </p>

            <h2>Changes</h2>
            <p>If these terms change, we’ll update the date at the top, and tell you in the app before an important change applies.</p>
            {region && (
              <>
                <h2>Law</h2>
                <p>These terms follow the laws of {region}.</p>
              </>
            )}
          </>
        }
      />
    </Book>
  );
}
