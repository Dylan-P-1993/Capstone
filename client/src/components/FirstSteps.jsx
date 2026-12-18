import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';

/** Whether this account hid a checklist, remembered on this device. */
function useHidden(name) {
  const { user } = useAuth();
  const key = `grimoire.firstSteps.${user.id}.${name}`;
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(key) === 'hidden';
    } catch {
      return false;
    }
  });
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(key, 'hidden');
    } catch {
      // Private browsing can block storage; it just comes back next visit.
    }
  };
  return [hidden, hide];
}

/** A numbered list of first things to do, ticked off as they're done. Goes away once all are done, or when hidden. */
function Checklist({ name, steps }) {
  const [hidden, hide] = useHidden(name);
  if (hidden || steps.every((s) => s.done)) return null;
  const left = steps.filter((s) => !s.done).length;
  return (
    <section className="first-steps" aria-labelledby={`first-steps-${name}`}>
      <div className="first-steps-head">
        <h2 id={`first-steps-${name}`}>Getting started</h2>
        <span className="muted small">{left} of {steps.length} left</span>
        <button type="button" className="link-button small" onClick={hide}>Hide</button>
      </div>
      <ol>
        {steps.map((s, i) => (
          <li key={s.title} className={s.done ? 'done' : ''}>
            <span className="step-mark" aria-hidden="true">{s.done ? '✓' : i + 1}</span>
            <div>
              <strong>{s.title}</strong>
              {s.done && <span className="visually-hidden"> (done)</span>}
              {!s.done && <p className="muted small">{s.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A new GM's first steps: campaign, players, a fight, and running it. */
export function GmFirstSteps({ campaigns }) {
  const { data } = useApi('/encounters');
  if (!data) return null;
  const fights = data.encounters;
  return (
    <Checklist
      name="gm"
      steps={[
        { title: 'Start a campaign', done: campaigns.length > 0, detail: 'Give it a name on the next page.' },
        {
          title: 'Invite your players',
          done: campaigns.some((c) => c.member_count > 1),
          detail: 'Open your campaign and send your players its invite link or code. Player accounts are free.',
        },
        {
          title: 'Build a fight',
          done: fights.some((e) => e.combatantCount > 0),
          detail: <>Under the <Link to="/gm/encounters">Encounters</Link> ribbon, make a fight and drag monsters into it.</>,
        },
        {
          title: 'Run it at the table',
          done: fights.some((e) => e.status !== 'draft'),
          detail: 'Move the fight into your campaign, press Roll initiative, then Start fight. Your players follow along on their own screens.',
        },
      ]}
    />
  );
}

/** A new player's first steps: a character, a campaign, and bringing the character along. */
export function PlayerFirstSteps({ characters }) {
  const { data } = useApi('/campaigns');
  if (!data) return null;
  return (
    <Checklist
      name="player"
      steps={[
        {
          title: 'Make a character',
          done: characters.length > 0,
          detail: <>Press <Link to="/play/characters/new">Create a character</Link>. The sheet does the math as you go.</>,
        },
        {
          title: 'Join your GM’s campaign',
          done: data.campaigns.length > 0,
          detail: <>Ask your GM for the invite code and enter it under <Link to="/play/campaigns">Campaigns</Link>.</>,
        },
        {
          title: 'Bring your character to the table',
          done: characters.some((c) => c.campaignId),
          detail: 'Pick your character when you join, or from the campaign’s page afterwards.',
        },
      ]}
    />
  );
}
