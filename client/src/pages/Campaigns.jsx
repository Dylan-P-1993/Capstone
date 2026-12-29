import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { Spread } from '../components/Book.jsx';
import { GmFirstSteps } from '../components/FirstSteps.jsx';
import { useSiteConfig } from '../siteConfig.js';

/** Your campaigns on the left page. On the right, GMs start a new one and players join one. */
export default function Campaigns() {
  const { user } = useAuth();
  const isGM = user.accountType === 'gm';
  const { data, error, loading, reload } = useApi('/campaigns');

  return (
    <Spread
      left={
        <>
          <p className="eyebrow">{isGM ? 'Games you run' : 'Games you play in'}</p>
          <h1 className="title small">Your campaigns</h1>
          {loading ? (
            <Loading label="Finding your campaigns…" />
          ) : error ? (
            <ErrorNote error={error} onRetry={reload} />
          ) : (
            <>
              {isGM && <GmFirstSteps campaigns={data.campaigns} />}
              <CampaignList campaigns={data.campaigns} isGM={isGM} />
            </>
          )}
        </>
      }
      right={isGM ? <CreateForm /> : (
        <>
          <JoinForm />
          <RunYourOwn />
        </>
      )}
    />
  );
}

function CampaignList({ campaigns, isGM }) {
  if (campaigns.length === 0) {
    return (
      <div className="empty-state">
        <p className="lede">No campaigns yet.</p>
        <p className="muted">
          {isGM
            ? 'Start one on the next page. You’ll get an invite code to give your players.'
            : 'Ask your GM for their invite code and enter it on the next page.'}
        </p>
      </div>
    );
  }

  return (
    <ul className="campaign-list">
      {campaigns.map((c) => (
        <li key={c.id}>
          <Link to={`/campaigns/${c.id}`} className="campaign-card">
            <span className="campaign-name">{c.name}</span>
            <span className={`role-badge ${c.role}`}>{c.role === 'gm' ? 'GM' : 'Player'}</span>
            <span className="muted campaign-meta">
              {c.role === 'gm' ? 'You run this game' : `Run by ${c.gm_name}`} ·{' '}
              {c.member_count} {c.member_count === 1 ? 'member' : 'members'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CreateForm() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { campaign } = await api('/campaigns', { method: 'POST', body: { name: name.trim() } });
      navigate(`/campaigns/${campaign.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <h2>Start a campaign</h2>
      <label>
        Campaign name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required placeholder="Like The Sunken Crown" />
        <small>You’ll get an invite code to share with your players.</small>
      </label>
      <ErrorNote error={error} />
      <button className="button" disabled={busy || !name.trim()}>
        {busy ? 'Creating…' : 'Create campaign'}
      </button>
      <p className="muted small">
        Fights you plan ahead of time live under the <Link to="/gm/encounters">Encounters</Link> ribbon. Move one into a
        campaign when you’re ready to run it.
      </p>
    </form>
  );
}

/** For players who want to run a game themselves: GM accounts are separate, so this starts a new one. */
function RunYourOwn() {
  const { logout } = useAuth();
  const plan = useSiteConfig()?.plan;
  const navigate = useNavigate();
  const startGm = () => {
    logout();
    navigate('/register?as=gm');
  };
  return (
    <section className="run-your-own">
      <h2>Want to run a game yourself?</h2>
      <p className="muted">
        GM accounts are separate from player accounts. Make one with a different email to build campaigns and fights;
        this account keeps your characters.{plan && ` GMs get a ${plan.trialDays}-day free trial.`}
      </p>
      <button type="button" className="button small ghost" onClick={startGm}>Log out and make a GM account</button>
    </section>
  );
}

function JoinForm() {
  const navigate = useNavigate();
  const mine = useApi('/characters');
  // An invite link from the GM fills in the code.
  const [params] = useSearchParams();
  const linkCode = params.get('code');
  const [code, setCode] = useState((linkCode || '').toUpperCase());
  const [characterId, setCharacterId] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  // Only characters that aren't already in a campaign can come along.
  const free = (mine.data?.characters || []).filter((c) => !c.campaignId);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { inviteCode: code.trim(), ...(characterId && { characterId: Number(characterId) }) };
      const { campaign } = await api('/campaigns/join', { method: 'POST', body });
      navigate(`/campaigns/${campaign.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <h2>Join a campaign</h2>
      <label>
        Invite code
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Like OWL-4F9T"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          required
        />
        <small>{linkCode ? 'Filled in from your GM’s invite link.' : 'Ask your GM for this.'}</small>
      </label>
      {free.length > 0 && (
        <label>
          Bring a character
          <select value={characterId} onChange={(e) => setCharacterId(e.target.value)}>
            <option value="">Not yet (I’ll choose or make one later)</option>
            {free.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}, {c.race} {c.classes.map((k) => `${k.name} ${k.levels}`).join(' / ')}
              </option>
            ))}
          </select>
        </label>
      )}
      <ErrorNote error={error} />
      <button className="button" disabled={busy}>
        {busy ? 'Joining…' : 'Join campaign'}
      </button>
    </form>
  );
}
