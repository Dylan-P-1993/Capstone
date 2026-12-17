import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { useCampaign } from '../campaign/CampaignBook.jsx';
import { Spread } from '../components/Book.jsx';
import { homeFor } from '../paths.js';

/** One campaign: its name and settings on the left page, its members and their characters on the right. */
export default function CampaignPage() {
  const { id } = useParams();
  const { data, setData, error, loading, reload } = useApi(`/campaigns/${id}`);
  const { reloadCampaign } = useCampaign();

  if (loading) return <Loading />;
  if (error) {
    return (
      <Spread left={<ErrorNote error={error} onRetry={error.status === 404 ? undefined : reload} />} right={null} />
    );
  }

  const { campaign, members } = data;
  const isGM = campaign.role === 'gm';
  // Lets the smaller parts below update the page without loading it again.
  const updateCampaign = (changes) => setData((d) => ({ ...d, campaign: { ...d.campaign, ...changes } }));
  const removeMember = (userId) => setData((d) => ({ ...d, members: d.members.filter((m) => m.id !== userId) }));
  // The new name also goes up to the book's title above the tabs.
  const renamed = (changes) => {
    updateCampaign(changes);
    reloadCampaign();
  };

  return (
    <Spread
      className="campaign-page"
      left={
        <>
          <p className="eyebrow">{isGM ? 'You are the GM' : 'You are a player'}</p>
          {isGM ? (
            <CampaignName campaign={campaign} onRenamed={renamed} />
          ) : (
            <h1 className="title small">{campaign.name}</h1>
          )}
          {isGM ? (
            <InviteCode campaign={campaign} onNewCode={updateCampaign} />
          ) : (
            <MyPlace campaign={campaign} members={members} />
          )}
          <DangerZone campaign={campaign} />
        </>
      }
      right={<MemberList campaign={campaign} members={members} onRemoved={removeMember} />}
    />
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

/** For players: which of their characters are in this campaign, and how to add one. */
function MyPlace({ campaign, members }) {
  const { user } = useAuth();
  const me = members.find((m) => m.id === user.id);
  const gm = members.find((m) => m.role === 'gm');
  const mine = me?.characters || [];
  return (
    <section className="my-place">
      <p>
        Run by <strong>{gm?.username}</strong>. Ask them for the invite code if a friend wants to join.
      </p>
      <h2>Your characters here</h2>
      {mine.length ? (
        <ul className="plain-list">
          {mine.map((ch) => (
            <li key={ch.id}>
              <Link to={`/campaigns/${campaign.id}/characters/${ch.id}`}>{ch.name}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">
          None yet. <Link to={`/campaigns/${campaign.id}/sheet`}>Make one or bring one</Link> from the Character ribbon.
        </p>
      )}
    </section>
  );
}

/** The code players use to join. Only the GM sees it. */
function InviteCode({ campaign, onNewCode }) {
  const [copied, setCopied] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  // A link that opens the join form with the code already filled in.
  const link = `${window.location.origin}/play/campaigns?code=${campaign.invite_code}`;

  const copy = async (what) => {
    try {
      await navigator.clipboard.writeText(what === 'link' ? link : campaign.invite_code);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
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
        <button type="button" className="button small" onClick={() => copy('code')}>
          {copied === 'code' ? 'Copied!' : 'Copy'}
        </button>
        <button type="button" className="button ghost small" onClick={newCode} disabled={busy}>
          New code
        </button>
      </div>
      <p className="small">
        <button type="button" className="link-button" onClick={() => copy('link')}>
          {copied === 'link' ? 'Link copied!' : 'Copy an invite link'}
        </button>{' '}
        <span className="muted">that fills in the code for them.</span>
      </p>
      <ErrorNote error={error} />
    </section>
  );
}

/** Everyone in the campaign and their characters. The GM can remove players. */
function MemberList({ campaign, members, onRemoved }) {
  const { user } = useAuth();
  const [error, setError] = useState(null);

  const remove = async (member) => {
    if (!window.confirm(`Remove ${member.username} from the campaign? Their characters go back to their own book.`)) return;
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
        {campaign.role === 'player' && (
          <Link to={`/campaigns/${campaign.id}/characters/new`} className="button ghost small">
            Add a character
          </Link>
        )}
      </div>
      <ErrorNote error={error} />
      <ul className="member-list">
        {members.map((m) => (
          <li key={m.id}>
            <div>
              <strong>{m.username}</strong>
              {m.id === user.id && <span className="muted"> (you)</span>}{' '}
              <span className={`role-badge ${m.role}`}>{m.role === 'gm' ? 'GM' : 'Player'}</span>
              {m.role === 'player' && (
                <div className="muted">
                  {m.characters.length
                    ? m.characters.map((ch, i) => (
                        <span key={ch.id}>
                          {i > 0 && ', '}
                          <Link to={`/campaigns/${campaign.id}/characters/${ch.id}`}>{ch.name}</Link>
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
      ? `Delete “${campaign.name}”? Its encounters and notes will be lost, and players’ characters go back to their own books. This can’t be undone.`
      : `Leave “${campaign.name}”? Your characters in it come back to your own book.`;
    if (!window.confirm(question)) return;
    setError(null);
    try {
      const path = isGM ? `/campaigns/${campaign.id}` : `/campaigns/${campaign.id}/members/${user.id}`;
      await api(path, { method: 'DELETE' });
      navigate(isGM ? homeFor(user) : '/play/campaigns');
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
