import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Spread } from '../components/Book.jsx';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { prepareBody, statRows } from '../rules/ruleText.js';
import { parseMonster } from '../../../shared/pf1e/monster.js';
import CreatureBuilder from '../homebrew/CreatureBuilder.jsx';
import { minusSigns } from '../../../shared/pf1e/words.js';

const PAGE_SIZE = 25;

/** The GM's bestiary: search monsters, read a stat block, and add some to any of their encounters. */
export default function BestiaryPage() {
  // Inside a campaign's book, that campaign's fights are listed first.
  const { id } = useParams();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');
  const term = params.get('q') || '';
  const page = Math.max(0, Number(params.get('page')) || 0);
  const selected = params.get('entry');
  // 'new' to make a creature, or a homebrew creature's key to change it.
  const making = params.get('make');

  // Put the search in the address once typing pauses, so Back and refresh keep it.
  useEffect(() => {
    const t = setTimeout(() => {
      if (search.trim() === term) return;
      const next = new URLSearchParams(params);
      if (search.trim()) next.set('q', search.trim());
      else next.delete('q');
      next.delete('page');
      setParams(next, { replace: true });
    }, 250);
    return () => clearTimeout(t);
  }, [search, term, params, setParams]);

  const isGM = user.accountType === 'gm';
  const searchQuery = new URLSearchParams({ kind: 'creature', limit: PAGE_SIZE, offset: page * PAGE_SIZE });
  if (term) searchQuery.set('q', term);
  const results = useApi(isGM ? `/rules/search?${searchQuery}` : null);

  const change = (key, value, also = {}) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ [key]: value, ...also })) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next);
    // A new page of results starts at the top.
    if (key === 'page') window.scrollTo(0, 0);
  };

  if (!isGM) {
    return <Spread left={<ErrorNote error={new Error('Only GMs can use the bestiary.')} />} right={null} />;
  }

  const total = results.data?.total ?? 0;
  return (
    <Spread
      className="bestiary-page"
      left={
        <div className="bestiary-search">
          <p className="eyebrow">
            <Link to={id ? `/campaigns/${id}/combat` : '/gm/encounters'}>Encounters</Link>
          </p>
          <h1 className="title small">Bestiary</h1>
          <div className="make-creature">
            <button type="button" className="button small ghost" onClick={() => change('make', 'new', { entry: null })}>Make a creature</button>
            <p className="muted small">Your own creatures are listed as Homebrew, and only you see them.</p>
          </div>
          <label className="form-label" htmlFor="bestiary-search">Search monsters</label>
          <input
            id="bestiary-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Like goblin, dragon, undead"
          />
          {results.loading && <Loading label="Searching…" />}
          <ErrorNote error={results.error} onRetry={results.reload} />
          {results.data && (
            <p className="results-count">{total.toLocaleString()} {total === 1 ? 'creature' : 'creatures'}</p>
          )}
          <ul className="rule-list compact">
            {results.data?.results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className={`result-button ${r.id === selected ? 'chosen' : ''}`}
                  aria-current={r.id === selected ? 'true' : undefined}
                  onClick={() => change('entry', r.id)}
                >
                  <span className="rule-name">{r.name}</span>
                  {r.cr && <span className="rule-cr">CR {r.cr}</span>}
                  <span className="rule-book">{r.source_book}</span>
                </button>
              </li>
            ))}
          </ul>
          {total > PAGE_SIZE && (
            <div className="pager">
              <button type="button" className="button small ghost" disabled={page === 0}
                onClick={() => change('page', page - 1 || null)}>
                Previous
              </button>
              <span className="small">Page {page + 1} of {Math.ceil(total / PAGE_SIZE)}</span>
              <button type="button" className="button small ghost" disabled={(page + 1) * PAGE_SIZE >= total}
                onClick={() => change('page', page + 1)}>
                Next
              </button>
            </div>
          )}
        </div>
      }
      right={
        making ? (
          <MakeCreature
            key={making}
            makeKey={making}
            onSaved={(c) => { change('entry', c.id, { make: null }); results.reload(); }}
            onCancel={() => change('make', null)}
          />
        ) : selected ? (
          <Monster key={selected} entryId={selected} campaignId={id ? Number(id) : null} onClose={() => change('entry', null)}
            onEdit={(key) => change('make', key)} onDeleted={() => { change('entry', null); results.reload(); }} />
        ) : (
          <div className="empty-state">
            <h2>Pick a monster</h2>
            <p className="muted bestiary-hint">
              Choose one from the list to read its stat block. From there you can add it to an encounter, as many as you need.
            </p>
          </div>
        )
      }
    />
  );
}

/** The creature builder, empty or with one of the GM's homebrew creatures to change. */
function MakeCreature({ makeKey, onSaved, onCancel }) {
  const mine = useApi(makeKey === 'new' ? null : '/homebrew/creatures');
  if (makeKey === 'new') return <CreatureBuilder onSaved={onSaved} onCancel={onCancel} />;
  if (mine.loading || !mine.data) return <Loading />;
  const editing = mine.data.creatures.find((c) => c.key === makeKey);
  if (!editing) return <ErrorNote error={new Error('That creature isn’t in your bestiary.')} />;
  return <CreatureBuilder editing={editing} onSaved={onSaved} onCancel={onCancel} />;
}

/** One monster's stat block, with a form to add some to an encounter. A homebrew one can be changed or deleted. */
function Monster({ entryId, campaignId, onClose, onEdit, onDeleted }) {
  const { data, error, loading } = useApi(`/rules/entries/${entryId}`);
  const list = useApi('/encounters');
  const [target, setTarget] = useState('');
  const [count, setCount] = useState(1);
  const [done, setDone] = useState(null);
  const [addError, setAddError] = useState(null);
  const entry = data?.entry;
  const rows = useMemo(() => (entry ? statRows(entry) : []), [entry]);
  const body = useMemo(() => (entry ? prepareBody(entry.body_html) : ''), [entry]);

  if (loading) return <article className="monster"><Loading /></article>;
  if (error) return <article className="monster"><ErrorNote error={error} /></article>;

  // Fights in this campaign come first, then prepared ones, then other campaigns'.
  const rank = (e) => (e.campaignId === campaignId ? 0 : e.campaignId === null ? 1 : 2);
  const open = (list.data?.encounters || []).filter((e) => e.status !== 'ended').sort((x, y) => rank(x) - rank(y));
  const chosen = target || String(open[0]?.id || '');
  const m = parseMonster(entry.data);
  const hasStats = Boolean(entry.data?.hp);

  const remove = async () => {
    if (!window.confirm(`Delete ${entry.name} from your bestiary? This can’t be undone.`)) return;
    setAddError(null);
    try {
      await api(`/homebrew/creatures/${entry.id.split('/').pop()}`, { method: 'DELETE' });
      onDeleted();
    } catch (err) {
      setAddError(err);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    setAddError(null);
    setDone(null);
    try {
      await api(`/encounters/${chosen}/combatants`, { method: 'POST', body: { monsterId: entry.id, count: Number(count) || 1 } });
      const name = open.find((x) => String(x.id) === chosen)?.name;
      setDone(`Added ${Number(count) || 1} × ${entry.name} to ${name}.`);
      list.reload();
    } catch (err) {
      setAddError(err);
    }
  };

  return (
    <article className="monster" aria-labelledby="monster-name">
      <button type="button" className="link-button small" onClick={onClose}>Back to the list</button>
      <h2 id="monster-name">{entry.name}</h2>
      {entry.source_book === 'Homebrew' && (
        <p className="edit-row">
          <span className="muted small">Your homebrew creature.</span>
          <button type="button" className="button small ghost" onClick={() => onEdit(entry.id.split('/').pop())}>Change it</button>
          <button type="button" className="link-button small" onClick={remove}>Delete</button>
        </p>
      )}
      {hasStats && (
        <dl className="stat-row">
          <div className="stat"><dt>HP</dt><dd>{m.hp}</dd></div>
          <div className="stat"><dt>AC</dt><dd>{m.ac}</dd></div>
          <div className="stat"><dt>Init</dt><dd>{m.init >= 0 ? `+${m.init}` : `−${Math.abs(m.init)}`}</dd></div>
          {m.cr && <div className="stat"><dt>CR</dt><dd>{m.cr}</dd></div>}
          {m.xp !== null && <div className="stat"><dt>XP</dt><dd>{m.xp.toLocaleString()}</dd></div>}
        </dl>
      )}

      {hasStats ? (
        open.length ? (
          <form className="add-to-encounter edit-row" onSubmit={add}>
            <label className="inline-label">
              Add
              <input type="number" min="1" max="20" className="score-input" value={count}
                onChange={(e) => setCount(e.target.value)} />
            </label>
            <label className="inline-label">
              to
              <select value={chosen} onChange={(e) => setTarget(e.target.value)}>
                {open.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.status === 'active' ? 'running, ' : ''}{e.campaignName ?? 'prepared'})
                  </option>
                ))}
              </select>
            </label>
            <button className="button small">Add to encounter</button>
            {done && <span className="small" role="status">{done}</span>}
          </form>
        ) : (
          list.data && (
            <p className="muted small">
              <Link to={campaignId ? `/campaigns/${campaignId}/combat` : '/gm/encounters'}>Create an encounter</Link> to add monsters to it.
            </p>
          )
        )
      ) : (
        <p className="muted small">This page covers a group of creatures. Pick a specific one to add it to a fight.</p>
      )}
      <ErrorNote error={addError} />

      {rows.length > 0 && (
        <dl className="stat-block">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{typeof value === 'string' ? minusSigns(value) : value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="rule-body" dangerouslySetInnerHTML={{ __html: body }} />
      <p className="attribution">{entry.attribution}</p>
    </article>
  );
}
