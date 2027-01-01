import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { useCampaign } from '../campaign/CampaignBook.jsx';
import { Spread } from '../components/Book.jsx';
import { homeFor } from '../paths.js';
import { XP_SPEEDS, xpForLevel } from '../../../shared/pf1e/advancement.js';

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
  // New XP and levels for the party's characters, straight from the server's answer.
  const applyParty = (chars) => setData((d) => ({
    ...d,
    members: d.members.map((m) => ({ ...m, characters: m.characters.map((c) => ({ ...c, ...chars.find((x) => x.id === c.id) })) })),
  }));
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
            <>
              <InviteCode campaign={campaign} onNewCode={updateCampaign} />
              <Leveling campaign={campaign} members={members} onSettings={updateCampaign} onParty={applyParty} />
            </>
          ) : (
            <MyPlace campaign={campaign} members={members} />
          )}
          <DangerZone campaign={campaign} />
        </>
      }
      right={<MemberList campaign={campaign} members={members} onRemoved={removeMember} onParty={applyParty} />}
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
      const data = await api(`/campaigns/${campaign.id}`, { method: 'PATCH', body: { name: name.trim() } });
      onRenamed({ name: data.campaign.name });
      setEditing(false);
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  return (
    <form className="form rename-form" onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && cancel()}>
      <label>
        Campaign name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required autoFocus />
      </label>
      <ErrorNote error={error} />
      <div className="button-row">
        <button className="button small" disabled={busy || !name.trim() || name.trim() === campaign.name}>
          Save
        </button>
        <button type="button" className="button ghost small" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/**
 * The GM's leveling controls: milestones or experience (at the Core Rulebook's speeds), whether players level up on
 * their own, a button that hands every character their next level, and XP for the whole party.
 */
function Leveling({ campaign, members, onSettings, onParty }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('');
  const [split, setSplit] = useState('split');
  const [message, setMessage] = useState('');
  const xpGame = campaign.advancement === 'xp';
  const count = members.reduce((n, m) => n + m.characters.length, 0);
  // Matches the server, which drops any remainder when it splits XP.
  const typed = Number.parseInt(amount, 10);
  const share = split === 'split' && count > 1 && typed > 0 ? Math.trunc(typed / count) : null;

  const run = async (fn) => {
    setBusy(true);
    setError(null);
    setMessage('');
    try {
      await fn();
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };
  // Settings change on screen at once, then save. If saving fails, they go back.
  const set = (changes) => {
    const was = { advancement: campaign.advancement, xp_speed: campaign.xp_speed, players_level_up: campaign.players_level_up, hp_method: campaign.hp_method };
    onSettings({
      ...(changes.advancement && { advancement: changes.advancement }),
      ...(changes.xpSpeed && { xp_speed: changes.xpSpeed }),
      ...(changes.playersLevelUp !== undefined && { players_level_up: changes.playersLevelUp }),
      ...(changes.hpMethod && { hp_method: changes.hpMethod }),
    });
    run(async () => {
      try {
        const { leveling } = await api(`/campaigns/${campaign.id}/leveling`, { method: 'PATCH', body: changes });
        onSettings(leveling);
      } catch (err) {
        onSettings(was);
        throw err;
      }
    });
  };
  const levelAll = () => run(async () => {
    const { leveled, characters } = await api(`/campaigns/${campaign.id}/level-up`, { method: 'POST' });
    onParty(characters);
    setMessage(leveled.length
      ? `${leveled.join(', ')} can level up now. Each player picks what the new level gives from the Level up button on their sheet.`
      : xpGame ? 'Nobody has enough XP for their next level yet, or they already have a level waiting.' : 'Everyone already has a level waiting to be taken.');
  });
  const award = (e) => {
    e.preventDefault();
    run(async () => {
      const { each, characters } = await api(`/campaigns/${campaign.id}/xp`, {
        method: 'POST', body: { amount: Number(amount), split: split === 'split' },
      });
      onParty(characters);
      setAmount('');
      setMessage(`Each character got ${each.toLocaleString('en-US')} XP.`);
    });
  };

  return (
    <section className="leveling-box form" aria-labelledby="leveling-heading">
      <h2 id="leveling-heading">Leveling</h2>
      <div className="method-toggle" role="radiogroup" aria-label="How characters gain levels">
        <label>
          <input type="radio" name="advancement" checked={!xpGame} onChange={() => set({ advancement: 'milestone' })} />
          Milestones
        </label>
        <label>
          <input type="radio" name="advancement" checked={xpGame} onChange={() => set({ advancement: 'xp' })} />
          Experience points
        </label>
      </div>
      {xpGame && (
        <label className="inline-label">
          XP speed
          <select value={campaign.xp_speed} onChange={(e) => set({ xpSpeed: e.target.value })}>
            {Object.entries(XP_SPEEDS).map(([key, name]) => (
              <option key={key} value={key}>{name} ({xpForLevel(2, key).toLocaleString('en-US')} XP for level 2)</option>
            ))}
          </select>
        </label>
      )}
      <label className="checkbox">
        <input type="checkbox" checked={campaign.players_level_up} onChange={(e) => set({ playersLevelUp: e.target.checked })} />
        Players can level up on their own
      </label>
      {/* The table's hit points rule for every character in the campaign. */}
      <label className="inline-label hp-rule">
        Hit points after 1st level
        <select value={campaign.hp_method || 'player'} onChange={(e) => set({ hpMethod: e.target.value })}>
          <option value="player">Each player picks</option>
          <option value="average">Average (half the die + 1)</option>
          <option value="max">Maximum (the full die)</option>
        </select>
      </label>
      <p className="muted small note">
        {!campaign.players_level_up
          ? 'Players wait for you. Level up the party gives every character their next level to take.'
          : xpGame
            ? 'Each player’s Level up button appears once they have enough XP.'
            : 'Each player’s Level up button is always there, so they level up when you say a milestone is reached.'}
      </p>
      <div>
        <button type="button" className="button small" disabled={busy || !count} onClick={levelAll}>
          Level up the party
        </button>
      </div>
      {xpGame && (
        <form className="add-row" onSubmit={award}>
          <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Like 1200"
            aria-label="Experience points to award" required />
          <select value={split} onChange={(e) => setSplit(e.target.value)} aria-label="How to share the XP">
            <option value="split">split between the party</option>
            <option value="each">to each character</option>
          </select>
          <button className="button small" disabled={busy || !count}>Award XP</button>
        </form>
      )}
      {xpGame && share !== null && (
        <p className="muted small note">That’s {share.toLocaleString('en-US')} XP for each of the {count} characters.</p>
      )}
      {!count && <p className="muted small note">Once players bring characters, you can hand out XP and levels here.</p>}
      {message && <p className="small note" role="status">{message}</p>}
      <ErrorNote error={error} />
    </section>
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
              {ch.as && <span className="muted"> · now as {ch.as}</span>}
              <span className="muted"> · level {ch.level}</span>
              {ch.levelsReady > 0 && (
                <> <Link to={`/campaigns/${campaign.id}/characters/${ch.id}/level-up`} className="ready-badge">level waiting: take it</Link></>
              )}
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
      <span className="visually-hidden" role="status">{copied ? 'Copied to the clipboard' : ''}</span>
      <ErrorNote error={error} />
    </section>
  );
}

/** Everyone in the campaign and their characters. The GM can remove players. */
function MemberList({ campaign, members, onRemoved, onParty }) {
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
        <h2 id="members-heading">Members <span className="muted small">({members.length})</span></h2>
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
                    ? m.characters.map((ch) => (
                        <CharacterLine key={ch.id} campaign={campaign} ch={ch} onParty={onParty} />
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

/** One character in the member list: level, XP in an XP game, a level waiting, and for the GM, XP for just them. */
function CharacterLine({ campaign, ch, onParty }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState(null);
  const [given, setGiven] = useState(null);
  const xpGame = campaign.advancement === 'xp';
  const give = async (e) => {
    e.preventDefault();
    setError(null);
    setGiven(null);
    try {
      const { characters } = await api(`/campaigns/${campaign.id}/xp`, { method: 'POST', body: { amount: Number(amount), characterId: ch.id } });
      onParty(characters);
      setGiven(Number(amount));
      setAmount('');
      setTimeout(() => setGiven(null), 3000);
    } catch (err) {
      setError(err);
    }
  };
  return (
    <div className="char-line">
      <Link to={`/campaigns/${campaign.id}/characters/${ch.id}`}>{ch.name}</Link>
      {ch.as && <span> · now as {ch.as}</span>}
      <span className="char-xp"> · level {ch.level}{xpGame && ` · ${ch.xp.toLocaleString('en-US')} XP`}</span>
      {ch.levelsReady > 0 && <> <span className="ready-badge">level waiting</span></>}
      {campaign.role === 'gm' && xpGame && (
        <form className="award-row" onSubmit={give}>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="XP"
            aria-label={`Experience points for ${ch.name}`} title="Use a minus sign to take XP away" required />
          <button className="button ghost small">Give XP</button>
          {given !== null && (
            <span className="small given" role="status">{given > 0 ? '+' : '−'}{Math.abs(given).toLocaleString('en-US')} XP</span>
          )}
        </form>
      )}
      <ErrorNote error={error} />
    </div>
  );
}

/** Delete the campaign (GM) or leave it (player). */
function DangerZone({ campaign }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const isGM = campaign.role === 'gm';

  const act = async () => {
    const question = isGM
      ? `Delete “${campaign.name}”? Its encounters and notes will be lost, and players’ characters go back to their own books. This can’t be undone.`
      : `Leave “${campaign.name}”? Your characters in it come back to your own book.`;
    if (!window.confirm(question)) return;
    setError(null);
    setBusy(true);
    try {
      const path = isGM ? `/campaigns/${campaign.id}` : `/campaigns/${campaign.id}/members/${user.id}`;
      await api(path, { method: 'DELETE' });
      navigate(isGM ? homeFor(user) : '/play/campaigns');
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <section className="danger-zone" aria-label={isGM ? 'Delete campaign' : 'Leave campaign'}>
      <ErrorNote error={error} />
      <button type="button" className="button ghost small" onClick={act} disabled={busy}>
        {isGM ? 'Delete campaign' : 'Leave campaign'}
      </button>
    </section>
  );
}
