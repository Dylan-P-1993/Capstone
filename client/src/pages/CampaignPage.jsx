import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';

/** One campaign: its members, and for the GM the invite code and settings. */
export default function CampaignPage() {
  const { id } = useParams();
  const { data, setData, error, loading, reload } = useApi(`/campaigns/${id}`);

  if (loading) return <Loading />;
  if (error) {
    return (
      <div className="book single">
        <div className="page">
          <ErrorNote error={error} onRetry={error.status === 404 ? undefined : reload} />
          <p>
            <Link to="/campaigns">Back to your campaigns</Link>
          </p>
        </div>
      </div>
    );
  }

  const { campaign, members } = data;
  const isGM = campaign.role === 'gm';
  // Lets the smaller parts below update the page without loading it again.
  const updateCampaign = (changes) => setData((d) => ({ ...d, campaign: { ...d.campaign, ...changes } }));
  const removeMember = (userId) => setData((d) => ({ ...d, members: d.members.filter((m) => m.id !== userId) }));

  return (
    <div className="book single">
      <div className="page campaign-page">
        <p className="eyebrow">
          <Link to="/campaigns">Your campaigns</Link> · {isGM ? 'You are the GM' : 'You are a player'}
        </p>
        {isGM ? (
          <CampaignName campaign={campaign} onRenamed={updateCampaign} />
        ) : (
          <h1 className="title small">{campaign.name}</h1>
        )}

        {isGM ? (
          <nav className="button-row campaign-links" aria-label="GM tools">
            <Link to={`/campaigns/${campaign.id}/combat`} className="button small">Encounters</Link>
            <Link to={`/campaigns/${campaign.id}/bestiary`} className="button small ghost">Bestiary</Link>
            <Link to={`/campaigns/${campaign.id}/notes`} className="button small ghost">Notes</Link>
          </nav>
        ) : (
          <nav className="button-row campaign-links" aria-label="Player tools">
            <Link to={`/campaigns/${campaign.id}/combat`} className="button small">Initiative</Link>
            <Link to={`/campaigns/${campaign.id}/notes`} className="button small ghost">Notes</Link>
          </nav>
        )}

        {isGM && <InviteCode campaign={campaign} onNewCode={updateCampaign} />}

        <MemberList campaign={campaign} members={members} onRemoved={removeMember} />

        <DangerZone campaign={campaign} />
      </div>
    </div>
  );
}

/** The campaign's name, with a Rename button for the GM. */
function CampaignName({ campaign, onRenamed }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(campaign.name);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!editing) {
    return (
      <div className="title-row">
        <h1 className="title small">{campaign.name}</h1>
        <button type="button" className="button ghost small" onClick={() => setEditing(true)}>
          Rename
        </button>
      </div>
    );
  }

  const cancel = () => {
    setName(campaign.name);
    setError(null);
    setEditing(false);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api(`/campaigns/${campaign.id}`, { method: 'PATCH', body: { name } });
      onRenamed({ name: data.campaign.name });
      setEditing(false);
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  return (
    <form className="form rename-form" onSubmit={save}>
      <label>
        Campaign name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required autoFocus />
      </label>
      <ErrorNote error={error} />
      <div className="button-row">
        <button className="button small" disabled={busy}>
          Save
        </button>
        <button type="button" className="button ghost small" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** The code players use to join. Only the GM sees it. */
function InviteCode({ campaign, onNewCode }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(campaign.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(new Error('Couldn’t copy it. Select the code and copy it yourself.'));
    }
  };

  const newCode = async () => {
    if (!window.confirm('Make a new invite code? The old one will stop working.')) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api(`/campaigns/${campaign.id}/invite-code`, { method: 'POST' });
      onNewCode({ invite_code: data.inviteCode });
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  return (
    <section className="invite-box" aria-labelledby="invite-heading">
      <h2 id="invite-heading">Invite code</h2>
      <p className="muted">Share this with your players so they can join.</p>
      <div className="invite-row">
        <code className="invite-code">{campaign.invite_code}</code>
        <button type="button" className="button small" onClick={copy}>
          {copied ? 'Copied!' : 'Copy'}
        </button>
        <button type="button" className="button ghost small" onClick={newCode} disabled={busy}>
          New code
        </button>
      </div>
      <ErrorNote error={error} />
    </section>
  );
}

/** Everyone in the campaign and their characters. The GM can remove players. */
function MemberList({ campaign, members, onRemoved }) {
  const [error, setError] = useState(null);

  const remove = async (member) => {
    if (!window.confirm(`Remove ${member.username} from the campaign? Their characters will be deleted.`)) return;
    setError(null);
    try {
      await api(`/campaigns/${campaign.id}/members/${member.id}`, { method: 'DELETE' });
      onRemoved(member.id);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <section aria-labelledby="members-heading">
      <div className="title-row">
        <h2 id="members-heading">Members</h2>
        <Link to={`/campaigns/${campaign.id}/characters/new`} className="button small">
          Create a character
        </Link>
      </div>
      <ErrorNote error={error} />
      <ul className="member-list">
        {members.map((m) => (
          <li key={m.id}>
            <div>
              <strong>{m.username}</strong>{' '}
              <span className={`role-badge ${m.role}`}>{m.role === 'gm' ? 'GM' : 'Player'}</span>
              {m.role === 'player' && (
                <div className="muted">
                  {m.characters.length
                    ? m.characters.map((ch, i) => (
                        <span key={ch.id}>
                          {i > 0 && ', '}
                          <Link to={`/characters/${ch.id}`}>{ch.name}</Link>
                        </span>
                      ))
                    : 'No character yet'}
                </div>
              )}
            </div>
            {campaign.role === 'gm' && m.role === 'player' && (
              <button type="button" className="link-button" onClick={() => remove(m)}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {members.length === 1 && campaign.role === 'gm' && (
        <p className="muted">No players yet. Send them the invite code above.</p>
      )}
    </section>
  );
}

/** Delete the campaign (GM) or leave it (player). */
function DangerZone({ campaign }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const isGM = campaign.role === 'gm';

  const act = async () => {
    const question = isGM
      ? `Delete “${campaign.name}”? Every character, encounter and note in it will be lost. This can’t be undone.`
      : `Leave “${campaign.name}”? Your characters in it will be deleted.`;
    if (!window.confirm(question)) return;
    setError(null);
    try {
      const path = isGM ? `/campaigns/${campaign.id}` : `/campaigns/${campaign.id}/members/${user.id}`;
      await api(path, { method: 'DELETE' });
      navigate('/campaigns');
    } catch (err) {
      setError(err);
    }
  };

  return (
    <section className="danger-zone" aria-label={isGM ? 'Delete campaign' : 'Leave campaign'}>
      <ErrorNote error={error} />
      <button type="button" className="button ghost small" onClick={act}>
        {isGM ? 'Delete campaign' : 'Leave campaign'}
      </button>
    </section>
  );
}
