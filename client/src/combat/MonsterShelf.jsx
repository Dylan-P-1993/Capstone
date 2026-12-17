import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { CR_CHOICES, CREATURE_TYPES } from '../../../shared/pf1e/monster.js';

const PAGE_SIZE = 30;
// The drag carries this type, so the fight only accepts monsters dropped from this list.
export const MONSTER_DRAG = 'application/x-grimoire-monster';

/** Reads a monster dropped on the fight, or null if something else was dropped. */
export function droppedMonster(e) {
  try {
    const m = JSON.parse(e.dataTransfer.getData(MONSTER_DRAG));
    return typeof m?.id === 'string' ? m : null;
  } catch {
    return null;
  }
}

/** Keeps "How many" between 1 and 20. */
const howMany = (count) => Math.min(20, Math.max(1, Number.parseInt(count, 10) || 1));

/**
 * The bestiary as a list for building fights: filter by name, type and CR,
 * then drag a monster onto the fight or press Add.
 */
export default function MonsterShelf({ onAdd, onDragChange, bestiaryPath, disabled }) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ q: '', type: '', crMin: '', crMax: '' });
  const [count, setCount] = useState(1);
  const [pages, setPages] = useState({ key: null, monsters: [], total: 0 });
  const [more, setMore] = useState({ key: null, offset: 0 });
  const [error, setError] = useState(null);
  const [tries, setTries] = useState(0);

  // Wait until typing pauses before searching.
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.q === search.trim() ? f : { ...f, q: search.trim() })), 250);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  const key = params.toString();
  // A new filter starts the list over.
  const offset = more.key === key ? more.offset : 0;

  // Loads a page of monsters; "Show more" adds the next page below the last.
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(params);
    query.set('limit', PAGE_SIZE);
    query.set('offset', offset);
    setError(null);
    api(`/rules/monsters?${query}`, { signal: controller.signal })
      .then((data) =>
        setPages((p) => ({
          key,
          monsters: offset && p.key === key ? [...p.monsters, ...data.monsters] : data.monsters,
          total: data.total,
        })),
      )
      .catch((err) => err.name !== 'AbortError' && setError(err));
    return () => controller.abort();
    // params is rebuilt every render; key says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, offset, tries]);

  const loading = !error && pages.key !== key || pages.monsters.length < Math.min(pages.total, offset + PAGE_SIZE);
  const change = (name) => (e) => setFilters((f) => ({ ...f, [name]: e.target.value }));
  const anyFilter = search || filters.type || filters.crMin || filters.crMax;

  const startDrag = (e, m) => {
    e.dataTransfer.setData(MONSTER_DRAG, JSON.stringify({ id: m.id, name: m.name, count: howMany(count) }));
    e.dataTransfer.effectAllowed = 'copy';
    onDragChange?.(true);
  };

  return (
    <section className="monster-shelf" aria-labelledby="monster-shelf-title">
      <h2 id="monster-shelf-title">Monsters</h2>
      <p className="muted small">
        {disabled
          ? 'Pick a fight that hasn’t ended to add monsters to it.'
          : 'Drag a monster onto the fight, or press Add.'}
      </p>
      <div className="shelf-filters">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search, e.g. goblin"
          aria-label="Search monsters"
        />
        <select value={filters.type} onChange={change('type')} aria-label="Creature type">
          <option value="">Any type</option>
          {CREATURE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <label className="inline-label">
          CR
          <select value={filters.crMin} onChange={change('crMin')} aria-label="Lowest CR">
            <option value="">any</option>
            {CR_CHOICES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          to
          <select value={filters.crMax} onChange={change('crMax')} aria-label="Highest CR">
            <option value="">any</option>
            {CR_CHOICES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="inline-label">
          How many
          <input type="number" min="1" max="20" className="score-input" value={count}
            onChange={(e) => setCount(e.target.value)} />
        </label>
      </div>
      <div className="shelf-count small muted">
        {pages.key === key && `${pages.total.toLocaleString()} ${pages.total === 1 ? 'monster' : 'monsters'}`}
        {anyFilter && (
          <button
            type="button"
            className="link-button small"
            onClick={() => {
              setSearch('');
              setFilters({ q: '', type: '', crMin: '', crMax: '' });
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      <ErrorNote error={error} onRetry={() => setTries((n) => n + 1)} />
      <ul className="shelf-list" aria-label="Monsters to add">
        {pages.key === key &&
          pages.monsters.map((m) => (
            <li
              key={m.id}
              className="shelf-monster"
              draggable={!disabled}
              onDragStart={(e) => startDrag(e, m)}
              onDragEnd={() => onDragChange?.(false)}
              title={disabled ? undefined : `Drag ${m.name} onto the fight`}
            >
              <span className="shelf-grip" aria-hidden="true">⠿</span>
              <span className="shelf-cr" title="Challenge rating">CR {m.cr ?? '—'}</span>
              <span className="shelf-main">
                <Link to={`${bestiaryPath}?entry=${encodeURIComponent(m.id)}`} className="shelf-name" draggable={false}>
                  {m.name}
                </Link>
                <span className="small muted">
                  {[m.size, m.type].filter(Boolean).join(' ')} · HP {m.hp} · AC {m.ac}
                  {m.xp !== null && ` · ${m.xp.toLocaleString()} XP`}
                </span>
              </span>
              <button
                type="button"
                className="button small ghost"
                disabled={disabled}
                onClick={() => onAdd({ id: m.id, name: m.name, count: howMany(count) })}
                aria-label={`Add ${howMany(count)} ${m.name}`}
              >
                Add
              </button>
            </li>
          ))}
      </ul>
      {loading && <Loading label="Finding monsters…" />}
      {pages.key === key && !pages.total && <p className="muted small">No monsters match. Try a wider CR range.</p>}
      {pages.key === key && pages.monsters.length < pages.total && !loading && (
        <button type="button" className="button small ghost" onClick={() => setMore({ key, offset: pages.monsters.length })}>
          Show more
        </button>
      )}
    </section>
  );
}
