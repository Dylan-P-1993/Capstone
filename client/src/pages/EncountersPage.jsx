import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePoll } from '../hooks/usePoll.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import Tracker from '../combat/Tracker.jsx';

const STATUS_WORDS = { draft: 'not started', active: 'running', ended: 'ended' };

/** The GM's encounters: plan fights, add monsters and the party, then run initiative and HP. */
export default function EncountersPage() {
  const { id } = useParams();
  const campaign = useApi(`/campaigns/${id}`);

  if (campaign.loading) return <Loading />;
  if (campaign.error) {
    return (
      <div className="book single">
        <div className="page">
          <ErrorNote error={campaign.error} />
          <p><Link to="/campaigns">Back to your campaigns</Link></p>
        </div>
      </div>
    );
  }

  const { campaign: info } = campaign.data;
  return (
    <div className="book">
      <div className="page encounters-page">
        <p className="eyebrow">
          <Link to={`/campaigns/${info.id}`}>{info.name}</Link>
          {info.role === 'gm' && <> · <Link to={`/campaigns/${info.id}/bestiary`}>Bestiary</Link></>}
        </p>
        <h1 className="title small">Encounters</h1>
        {info.role === 'gm' ? (
          <EncounterManager campaignId={info.id} />
        ) : (
          <p className="muted">Only the GM runs encounters. The live initiative view for players is coming soon.</p>
        )}
      </div>
    </div>
  );
}

function EncounterManager({ campaignId }) {
  const { user } = useAuth();
  const list = useApi(`/campaigns/${campaignId}/encounters`);
  // The running fight is checked every 3 seconds, so turns players end show up here.
  const live = usePoll(`/campaigns/${campaignId}/encounters/active`);
  const [selectedId, setSelectedId] = useState(null);
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const runningId = live.data?.encounter?.id ?? null;
  const encounters = list.data?.encounters || [];

  // Open the running fight first, or else the newest one.
  useEffect(() => {
    if (selectedId === null && list.data) setSelectedId(runningId ?? encounters[0]?.id ?? null);
  }, [list.data, runningId, selectedId, encounters]);

  const create = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const { encounter } = await api(`/campaigns/${campaignId}/encounters`, { method: 'POST', body: { name } });
      setName('');
      list.reload();
      setSelectedId(encounter.id);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="encounters">
      <aside className="encounter-list" aria-label="Your encounters">
        <form className="new-encounter" onSubmit={create}>
          <label className="form-label" htmlFor="new-encounter-name">New encounter</label>
          <div className="add-row">
            <input
              id="new-encounter-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Goblin ambush"
              maxLength={100}
              required
            />
            <button className="button small">Create</button>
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
                onClick={() => setSelectedId(e.id)}
              >
                <span className="encounter-name">{e.name}</span>
                <span className="small muted">
                  <span className={`status status-${e.status}`}>{STATUS_WORDS[e.status]}</span>
                  {' · '}
                  {e.combatantCount} in the fight
                </span>
              </button>
            </li>
          ))}
        </ul>
        {list.data && !encounters.length && (
          <p className="muted small">Plan an encounter ahead of time, then start it when the fight begins.</p>
        )}
      </aside>

      <section className="encounter-detail">
        {selectedId ? (
          <EncounterDetail
            key={selectedId}
            id={selectedId}
            campaignId={campaignId}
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
        )}
      </section>
    </div>
  );
}

function EncounterDetail({ id, campaignId, me, live, onListChange, onDeleted }) {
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
    <div>
      <div className="title-row">
        <h2>
          {encounter.name}{' '}
          <span className={`status status-${encounter.status}`}>{STATUS_WORDS[encounter.status]}</span>
        </h2>
        <div className="button-row">
          {encounter.status === 'draft' && (
            <button type="button" className="button" onClick={() => setStatus('active')}>Start fight</button>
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
      {encounter.status !== 'ended' && (
        <AddCombatants encounter={encounter} campaignId={campaignId} run={run} />
      )}
      <Tracker encounter={encounter} isGM me={me} onChange={show} onRefresh={refresh} />
    </div>
  );
}

/** Adds the party, one character, or monsters found by searching the bestiary. */
function AddCombatants({ encounter, campaignId, run }) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [count, setCount] = useState(1);
  const [characterId, setCharacterId] = useState('');
  const party = useApi(`/campaigns/${campaignId}/characters`);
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
    add({ monsterId, count: Number(count) || 1 });
    setSearch('');
  };

  return (
    <div className="add-combatants">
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

      <div className="edit-row">
        <label className="inline-label grow">
          Add monsters
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="goblin, owlbear…"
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
        <Link to={`/campaigns/${campaignId}/bestiary`}>Browse the bestiary</Link>
      </p>
    </div>
  );
}
