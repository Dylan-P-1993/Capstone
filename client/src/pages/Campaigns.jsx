import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';

/** The logged-in home page: your campaigns, plus forms to start one or join one. */
export default function Campaigns() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi('/campaigns');

  return (
    <div className="book">
      <div className="page">
        <p className="eyebrow">Welcome, {user.username}</p>
        <h1 className="title small">Your campaigns</h1>

        <div className="dashboard">
          <section aria-labelledby="campaign-list-heading">
            <h2 id="campaign-list-heading" className="visually-hidden">
              Campaign list
            </h2>
            {loading ? (
              <Loading label="Finding your campaigns…" />
            ) : error ? (
              <ErrorNote error={error} onRetry={reload} />
            ) : (
              <CampaignList campaigns={data.campaigns} />
            )}
          </section>

          <aside className="dashboard-forms">
            <CreateForm />
            <JoinForm />
          </aside>
        </div>
      </div>
    </div>
  );
}

function CampaignList({ campaigns }) {
  if (campaigns.length === 0) {
    return (
      <div className="empty-state">
        <p className="lede">You’re not in any campaigns yet.</p>
        <p className="muted">Start one as the GM, or join a friend’s game with their invite code.</p>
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
      const { campaign } = await api('/campaigns', { method: 'POST', body: { name } });
      navigate(`/campaigns/${campaign.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <form className="form side-form" onSubmit={submit}>
      <h2>Start a campaign</h2>
      <label>
        Campaign name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
        <small>You’ll be the GM and get a code to share with your players.</small>
      </label>
      <ErrorNote error={error} />
      <button className="button" disabled={busy}>
        {busy ? 'Creating…' : 'Create campaign'}
      </button>
    </form>
  );
}

function JoinForm() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { campaign } = await api('/campaigns/join', { method: 'POST', body: { inviteCode: code } });
      navigate(`/campaigns/${campaign.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <form className="form side-form" onSubmit={submit}>
      <h2>Join a campaign</h2>
      <label>
        Invite code
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="e.g. OWL-4F9T"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          required
        />
        <small>Ask your GM for this.</small>
      </label>
      <ErrorNote error={error} />
      <button className="button" disabled={busy}>
        {busy ? 'Joining…' : 'Join campaign'}
      </button>
    </form>
  );
}
