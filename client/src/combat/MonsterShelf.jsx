import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { CR_CHOICES, CREATURE_TYPES } from '../../../shared/pf1e/monster.js';
import { ruleProps } from '../rules/ruleRef.js';

const PAGE_SIZE = 30;
// A press that moves this many pixels becomes a drag instead of a click.
const DRAG_START_PX = 6;
// Dragging this close to the top or bottom of the screen scrolls the page, so a phone can reach the fight below.
const EDGE_PX = 70;
// On a touch screen, holding a monster this long picks it up; a quicker swipe scrolls the page instead.
const HOLD_MS = 250;

/** The fight under the pointer: anything marked data-drop="fight", or null. */
const fightAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-drop="fight"]') ?? null;

/**
 * Dragging with the mouse, a finger or a pen, done by following the pointer ourselves.
 * A card with the monster's name follows the pointer, and letting go over the fight adds it.
 * With a finger, the grip picks a monster up straight away; anywhere else on its row, press and hold for a moment,
 * so a quick swipe still scrolls the list.
 */
function usePointerDrag({ onDrop, onDragChange, onOverChange }) {
  const [ghost, setGhost] = useState(null);
  const justDragged = useRef(false);

  const begin = (e, monster) => {
    // Buttons and boxes in the row keep working as usual.
    if (e.button !== 0 || e.target.closest('button, input, select')) return;
    // Stops the press from selecting text.
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY };
    const row = e.currentTarget;
    const touch = e.pointerType === 'touch' && !e.target.closest('.shelf-grip');
    // A mouse or the grip is ready at once; a finger elsewhere has to hold still first.
    let ready = !touch;
    let dragging = false;
    let over = false;
    const hold = touch && setTimeout(() => {
      ready = true;
      row.classList.add('picked-up');
      navigator.vibrate?.(15);
    }, HOLD_MS);
    // Once a monster is picked up, the finger moves it instead of scrolling the page.
    const noScroll = (ev) => {
      if (ready) ev.preventDefault();
    };
    window.addEventListener('touchmove', noScroll, { passive: false });
    let lastY = start.y;
    let scroller = 0;
    // Keeps scrolling while the pointer rests near an edge.
    const scrollNearEdge = () => {
      const step = lastY < EDGE_PX ? -12 : lastY > window.innerHeight - EDGE_PX ? 12 : 0;
      if (step) window.scrollBy(0, step);
      scroller = requestAnimationFrame(scrollNearEdge);
    };

    const move = (ev) => {
      if (!dragging && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < DRAG_START_PX) return;
      // A finger that moves before it's held long enough is scrolling, so this isn't a drag after all.
      if (!ready) {
        end(ev);
        return;
      }
      if (!dragging) {
        dragging = true;
        document.body.classList.add('dragging-monster');
        onDragChange?.(monster);
        scroller = requestAnimationFrame(scrollNearEdge);
      }
      lastY = ev.clientY;
      setGhost({ ...monster, x: ev.clientX, y: ev.clientY });
      const now = Boolean(fightAt(ev.clientX, ev.clientY));
      if (now !== over) {
        over = now;
        onOverChange?.(now);
      }
    };
    const end = (ev) => {
      clearTimeout(hold);
      row.classList.remove('picked-up');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('touchmove', noScroll);
      if (!dragging) return;
      cancelAnimationFrame(scroller);
      // The click that follows letting go shouldn't open the monster's link.
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      document.body.classList.remove('dragging-monster');
      setGhost(null);
      onDragChange?.(null);
      onOverChange?.(false);
      if (ev.type === 'pointerup' && fightAt(ev.clientX, ev.clientY)) onDrop(monster);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  return { ghost, begin, justDragged };
}

/** Keeps "How many" between 1 and 20. */
const howMany = (count) => Math.min(20, Math.max(1, Number.parseInt(count, 10) || 1));

/**
 * The bestiary as a list for building fights: filter by name, type and CR,
 * then drag a monster onto the fight or press Add.
 */
export default function MonsterShelf({ onAdd, onDragChange, onOverChange, bestiaryPath, disabled }) {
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

  const loading = !error && (pages.key !== key || pages.monsters.length < Math.min(pages.total, offset + PAGE_SIZE));
  const change = (name) => (e) => setFilters((f) => ({ ...f, [name]: e.target.value }));
  const anyFilter = search || filters.type || filters.crMin || filters.crMax;

  const drag = usePointerDrag({ onDrop: onAdd, onDragChange, onOverChange });

  return (
    <section className="monster-shelf" aria-labelledby="monster-shelf-title">
      <h2 id="monster-shelf-title">Monsters</h2>
      {disabled ? (
        <p className="shelf-locked" role="status">
          {disabled === 'ended'
            ? 'This fight has ended. Pick another fight, or press Run it again, to add monsters.'
            : 'First make a new fight or pick one on the right page. Then drag monsters into it.'}
        </p>
      ) : (
        <p className="muted small">Drag a monster onto the fight, or press Add. On a touch screen, press and hold a monster to pick it up.</p>
      )}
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
              data-draggable={disabled ? undefined : 'true'}
              onPointerDown={disabled ? undefined : (e) => drag.begin(e, { id: m.id, name: m.name, count: howMany(count) })}
              onClickCapture={(e) => drag.justDragged.current && e.preventDefault()}
              title={disabled ? undefined : `Drag ${m.name} onto the fight`}
            >
              <span className="shelf-grip" aria-hidden="true">⠿</span>
              <span className="shelf-cr" title="Challenge rating">CR {m.cr ?? '—'}</span>
              <span className="shelf-main">
                <Link to={`${bestiaryPath}?entry=${encodeURIComponent(m.id)}`} className="shelf-name" draggable={false} {...ruleProps({ id: m.id })}>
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
                disabled={Boolean(disabled)}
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
      {drag.ghost &&
        createPortal(
          <div className="drag-ghost" style={{ left: drag.ghost.x, top: drag.ghost.y }} aria-hidden="true">
            {drag.ghost.count > 1 ? `${drag.ghost.count} × ` : ''}{drag.ghost.name}
          </div>,
          document.body,
        )}
    </section>
  );
}
