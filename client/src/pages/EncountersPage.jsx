import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePoll } from '../hooks/usePoll.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { Spread } from '../components/Book.jsx';
import Tracker from '../combat/Tracker.jsx';
import { useCampaign } from '../campaign/CampaignBook.jsx';

export const STATUS_WORDS = { draft: 'not started', active: 'running', ended: 'ended' };

/** A campaign's fights. The GM plans and runs them; players watch the running fight and end their own turns. */
export default function EncountersPage() {
  const { campaign } = useCampaign();
  return campaign.role === 'gm' ? <EncounterManager campaignId={campaign.id} /> : <PlayerCombat campaignId={campaign.id} />;
}

/** What players see: their own characters on the left page, the whole initiative order on the right. Checked every 3 seconds. */
function PlayerCombat({ campaignId }) {
  const { user } = useAuth();
  const live = usePoll(`/campaigns/${campaignId}/encounters/active`);
  const fight = live.data?.encounter;

  if (!live.data) {
    return <Spread left={live.error ? <ErrorNote error={live.error} onRetry={live.refresh} /> : <Loading />} right={null} />;
  }
  if (!fight) {
    return (
      <Spread
        left={
          <div className="empty-state">
            <h1 className="title small">No fight right now</h1>
            <p className="muted">When your GM starts a fight, the initiative order shows up here by itself.</p>
          </div>
        }
        right={
          <div>
            <h2>While you wait</h2>
            <p>
              Your <Link to={`/campaigns/${campaignId}/sheet`}>character sheet</Link> has quick rolls for initiative,
              attacks and saves, with your bonuses already added.
            </p>
            <p className="muted">
              Once the fight starts, you’ll see whose turn it is, your HP and conditions, and an End my turn button when
              it’s your go.
            </p>
          </div>
        }
      />
    );
  }

  const mine = fight.combatants.filter((c) => c.ownerId === user.id);
  const acting = fight.combatants.find((c) => c.id === fight.currentCombatantId);
  const myTurn = fight.status === 'active' && acting?.ownerId === user.id;
  return (
    <Spread
      left={
        <div className="player-combat">
          <p className="eyebrow">Initiative</p>
          <h1 className="title small">{fight.name}</h1>
          {myTurn && (
            <p className="your-turn" role="status">
              It’s your turn, {acting.name}!
            </p>
          )}
          {/* Errors from a check are shown, but the last good copy of the fight stays on screen. */}
          <ErrorNote error={live.error} />
          {mine.length > 0 ? (
            <section className="my-combatants" aria-label="Your characters in this fight">
              {mine.map((c) => (
                <div key={c.id} className="my-combatant">
                  <Link to={`/campaigns/${campaignId}/characters/${c.characterId}`} className="my-name">{c.name}</Link>
                  <span className={c.hpCurrent <= 0 ? 'dying' : ''}>
                    HP {c.hpCurrent}/{c.hpMax} · AC {c.armorClass}
                  </span>
                  <span>
                    {c.conditions.length
                      ? c.conditions.map((k) => (
                          <span className="chip" key={k.id}>
                            {k.name}
                            {k.roundsRemaining ? ` (${k.roundsRemaining} ${k.roundsRemaining === 1 ? 'round' : 'rounds'})` : ''}
                          </span>
                        ))
                      : <span className="muted small">No conditions</span>}
                  </span>
                </div>
              ))}
            </section>
          ) : (
            <p className="muted">None of your characters are in this fight.</p>
          )}
          <p className="muted small">This updates by itself every few seconds.</p>
        </div>
      }
      right={<Tracker encounter={fight} isGM={false} me={user} onChange={live.accept} onRefresh={live.refresh} />}
    />
  );
}

/** The GM's fights in one campaign: the list on the left page, the chosen fight on the right. */
function EncounterManager({ campaignId }) {
  const { user } = useAuth();
  const list = useApi(`/campaigns/${campaignId}/encounters`);
  // The running fight is checked every 3 seconds, so turns players end show up here.
  const live = usePoll(`/campaigns/${campaignId}/encounters/active`);
  const [selectedId, setSelectedId] = useState(null);
  const runningId = live.data?.encounter?.id ?? null;
  const encounters = list.data?.encounters || [];
  const firstId = encounters[0]?.id ?? null;

  // Open the running fight first, or else the newest one.
  useEffect(() => {
    if (selectedId === null && list.data) setSelectedId(runningId ?? firstId);
  }, [list.data, runningId, selectedId, firstId]);

  return (
    <Spread
      left={
        <>
          <p className="eyebrow">
            <Link to={`/campaigns/${campaignId}/bestiary`}>Bestiary</Link> · <Link to="/gm/encounters">Prepared fights</Link>
          </p>
          <h1 className="title small">Encounters</h1>
          <EncounterList
            list={list}
            encounters={encounters}
            selectedId={selectedId}
            onSelect={setSelectedId}
            createPath={`/campaigns/${campaignId}/encounters`}
            empty="Plan an encounter ahead of time, then start it when the fight begins."
          />
        </>
      }
      right={
        selectedId ? (
          <EncounterDetail
            key={selectedId}
            id={selectedId}
            me={user}
            live={selectedId === runningId ? live : null}
            onListChange={() => {
              list.reload();
              live.refresh();
            }}
            onDeleted={() => {
              setSelectedId(null);
              list.reload();
              live.refresh();
            }}
          />
        ) : (
          list.data && <p className="muted">Create an encounter to begin.</p>
        )
      }
    />
  );
}

/** A form to make a new encounter, and the list of encounters to choose from. */
export function EncounterList({ list, encounters, selectedId, onSelect, createPath, empty }) {
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const create = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { encounter } = await api(createPath, { method: 'POST', body: { name: name.trim() } });
      setName('');
      list.reload();
      onSelect(encounter.id);
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  return (
    <div className="encounter-list">
      <form className="new-encounter" onSubmit={create}>
        <label className="form-label" htmlFor="new-encounter-name">New encounter</label>
        <div className="add-row">
          <input
            id="new-encounter-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Goblin ambush"
            maxLength={100}
            required
          />
          <button className="button small" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create'}</button>
        </div>
      </form>
      <ErrorNote error={error} />
      {list.loading && <Loading />}
      <ErrorNote error={list.error} onRetry={list.reload} />
      <ul>
        {encounters.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              className={`encounter-link ${e.id === selectedId ? 'chosen' : ''}`}
              aria-current={e.id === selectedId ? 'true' : undefined}
              onClick={() => onSelect(e.id)}
            >
              <span className="encounter-name">{e.name}</span>
              <span className="small muted">
                {/* Encounters not in a campaign yet are prepared fights. */}
                <span className={`status status-${e.status}`}>{e.campaignId === null ? 'prepared' : STATUS_WORDS[e.status]}</span>
                {' · '}
                {e.combatantCount} in the fight
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.data && !encounters.length && <p className="muted small">{empty}</p>}
    </div>
  );
}

/**
 * One encounter: its controls, a form to add combatants, and the initiative order.
 * A prepared encounter (not in a campaign yet) can be moved into one of the GM's campaigns to run it.
 */
export function EncounterDetail({ id, me, live, onListChange, onDeleted }) {
  // The running fight comes from the 3-second check; any other encounter is loaded once.
  const own = useApi(live ? null : `/encounters/${id}`);
  const encounter = live ? live.data?.encounter : own.data?.encounter;
  const [error, setError] = useState(null);

  const show = (res) => {
    if (live && res.encounter.status === 'active') live.accept(res);
    else own.setData(() => ({ encounter: res.encounter }));
  };
  const refresh = () => (live ? live.refresh() : own.reload());

  const run = async (action, { listChanged = false } = {}) => {
    setError(null);
    try {
      const res = await action();
      if (res?.encounter) show(res);
      if (listChanged) onListChange();
    } catch (err) {
      setError(err);
    }
  };

  if (!encounter) return own.error ? <ErrorNote error={own.error} /> : <Loading />;

  const prepared = encounter.campaignId === null;
  const setStatus = (status) =>
    run(() => api(`/encounters/${id}`, { method: 'PATCH', body: { status } }), { listChanged: true });
  const remove = () => {
    if (!window.confirm(`Delete “${encounter.name}”? This can’t be undone.`)) return;
    run(async () => {
      await api(`/encounters/${id}`, { method: 'DELETE' });
      onDeleted();
    });
  };

  return (
    <div className="encounter-detail">
      <div className="title-row">
        <h2>
          {encounter.name}{' '}
          <span className={`status status-${encounter.status}`}>{prepared ? 'prepared' : STATUS_WORDS[encounter.status]}</span>
        </h2>
        <div className="button-row">
          {!prepared && encounter.status === 'draft' && (
            <button type="button" className="button" onClick={() => setStatus('active')} disabled={!encounter.combatants.length}
              title={encounter.combatants.length ? undefined : 'Add the party or some monsters first'}>Start fight</button>
          )}
          {encounter.status === 'active' && (
            <button type="button" className="button ghost" onClick={() => setStatus('ended')}>End fight</button>
          )}
          {encounter.status === 'ended' && (
            <button type="button" className="button ghost" onClick={() => setStatus('draft')}>Run it again</button>
          )}
          <button type="button" className="link-button" onClick={remove}>Delete</button>
        </div>
      </div>
      <ErrorNote error={error} />
      {prepared && <RunInCampaign encounter={encounter} run={run} />}
      {encounter.status !== 'ended' && <AddCombatants encounter={encounter} run={run} />}
      <Tracker encounter={encounter} isGM me={me} onChange={show} onRefresh={refresh} />
    </div>
  );
}

/** Moves a prepared encounter into one of the GM's campaigns, ready to start there. */
function RunInCampaign({ encounter, run }) {
  const navigate = useNavigate();
  const campaigns = useApi('/campaigns');
  const [target, setTarget] = useState('');
  const mine = (campaigns.data?.campaigns || []).filter((c) => c.role === 'gm');

  const move = () =>
    run(async () => {
      await api(`/encounters/${encounter.id}`, { method: 'PATCH', body: { campaignId: Number(target) } });
      navigate(`/campaigns/${target}/combat`);
    });

  return (
    <div className="run-in-campaign edit-row">
      {mine.length ? (
        <>
          <label className="inline-label">
            Run it in
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Choose a campaign…</option>
              {mine.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <button type="button" className="button small" disabled={!target} onClick={move}>
            Move to campaign
          </button>
        </>
      ) : (
        campaigns.data && (
          <span className="muted small">
            <Link to="/gm">Start a campaign</Link> to run this fight with your players.
          </span>
        )
      )}
    </div>
  );
}

/** Adds the party, one character, or monsters found by searching the bestiary. Characters need a campaign. */
function AddCombatants({ encounter, run }) {
  const campaignId = encounter.campaignId;
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [count, setCount] = useState(1);
  const [characterId, setCharacterId] = useState('');
  const party = useApi(campaignId ? `/campaigns/${campaignId}/characters` : null);
  const results = useApi(term ? `/rules/search?${new URLSearchParams({ kind: 'creature', q: term, limit: 8 })}` : null);

  // Wait until typing pauses before searching.
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const inFight = new Set(encounter.combatants.map((c) => c.characterId).filter(Boolean));
  const available = (party.data?.characters || []).filter((c) => !inFight.has(c.id));
  const add = (body) =>
    run(() => api(`/encounters/${encounter.id}/combatants`, { method: 'POST', body }), { listChanged: true });

  const addMonster = (monsterId) => {
    add({ monsterId, count: Math.min(20, Math.max(1, Number.parseInt(count, 10) || 1)) });
    setSearch('');
  };

  return (
    <div className="add-combatants">
      {campaignId ? (
        <div className="edit-row">
          <button type="button" className="button small" onClick={() => add({ party: true })} disabled={!available.length}>
            Add the whole party
          </button>
          {available.length > 0 && (
            <>
              <label className="inline-label">
                or one character
                <select value={characterId} onChange={(e) => setCharacterId(e.target.value)}>
                  <option value="">Choose…</option>
                  {available.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.owner})</option>)}
                </select>
              </label>
              <button
                type="button"
                className="button small ghost"
                disabled={!characterId}
                onClick={() => {
                  add({ characterId: Number(characterId) });
                  setCharacterId('');
                }}
              >
                Add
              </button>
            </>
          )}
          {party.data && !available.length && (
            <span className="muted small">
              {party.data.characters.length ? 'The whole party is in this fight.' : 'Nobody in the campaign has a character yet.'}
            </span>
          )}
        </div>
      ) : (
        <p className="muted small">The party joins once you move this fight into a campaign.</p>
      )}

      <div className="edit-row">
        <label className="inline-label grow">
          Add monsters
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. goblin, owlbear"
          />
        </label>
        <label className="inline-label">
          How many
          <input
            type="number"
            min="1"
            max="20"
            className="score-input"
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </label>
      </div>
      {term && search.trim() && (
        <ul className="monster-results" aria-label="Bestiary results">
          {results.loading && <li><Loading label="Searching…" /></li>}
          {results.data?.results.map((r) => (
            <li key={r.id}>
              <span>
                <strong>{r.name}</strong> <span className="muted small">{r.source_book}</span>
              </span>
              <button type="button" className="button small" onClick={() => addMonster(r.id)}>
                Add {Number(count) > 1 ? count : ''}
              </button>
            </li>
          ))}
          {results.data && !results.data.results.length && <li className="muted small">No creatures match.</li>}
        </ul>
      )}
      <p className="muted small">
        Initiative is rolled for everyone you add. Type over any initiative to change it.{' '}
        <Link to={campaignId ? `/campaigns/${campaignId}/bestiary` : '/gm/bestiary'}>Browse the bestiary</Link>
      </p>
    </div>
  );
}
