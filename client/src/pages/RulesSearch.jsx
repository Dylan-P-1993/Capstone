import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { useRulesBase } from '../hooks/useRulesBase.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { humanize } from '../rules/ruleText.js';
import { spellListName } from '../../../shared/pf1e/words.js';
import { Spread } from '../components/Book.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import BookmarkList from './Bookmarks.jsx';

const PAGE_SIZE = 25;
const SPELL_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Builds the API search address from the filters in the page's address bar, or null if nothing is chosen. */
function searchPath(params) {
  const q = params.get('q') || '';
  const kind = params.get('kind') || '';
  const book = params.get('book') || '';
  if (!q && !kind && !book) return null;

  const api = new URLSearchParams({ limit: PAGE_SIZE, offset: (Math.max(Number(params.get('page')) || 1, 1) - 1) * PAGE_SIZE });
  if (q) api.set('q', q);
  if (kind) api.set('kind', kind);
  if (book) api.set('book', book);
  // Spell list and level only make sense for spells.
  if (kind === 'spell' && params.get('list')) api.append('tag', `list:${params.get('list')}`);
  if (kind === 'spell' && params.get('level')) api.append('tag', `level:${params.get('level')}`);
  return `/rules/search?${api}`;
}

/** The rules library: search by name or text, and narrow it down by kind, book, and spell list and level. */
export default function RulesSearch() {
  // The search lives in the address bar, so the back button and shared links keep it.
  const [params, setParams] = useSearchParams();
  const filters = useApi('/rules/filters');
  const results = useApi(searchPath(params));
  const [text, setText] = useState(params.get('q') || '');

  // Keep the search box in step when the address changes, like after pressing back.
  useEffect(() => setText(params.get('q') || ''), [params]);

  /** Changes some filters and goes back to the first page of results. */
  const change = (changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    if (next.get('kind') !== 'spell') {
      next.delete('list');
      next.delete('level');
    }
    setParams(next);
  };

  const submit = (e) => {
    e.preventDefault();
    change({ q: text.trim() });
  };

  const kind = params.get('kind') || '';
  const choices = filters.data;
  const anyFilter = ['kind', 'book', 'list', 'level'].some((key) => params.get(key));
  // Keeps the words typed in the search box and drops every filter.
  const clearFilters = () => change({ kind: '', book: '', list: '', level: '' });

  const left = (
    <>
      <p className="eyebrow">Pathfinder 1e</p>
      <h1 className="title small">Rules library</h1>

      <form className="rules-search" role="search" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="rules-q">
          Search the rules
        </label>
        <input
          id="rules-q"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search spells, feats, monsters, rules…"
          maxLength={200}
        />
        <button className="button">Search</button>
      </form>

      <ErrorNote error={filters.error} onRetry={filters.reload} />
      {choices && (
        <div className="rules-filters">
          <label>
            Kind
            <select value={kind} onChange={(e) => change({ kind: e.target.value })}>
              <option value="">Any kind</option>
              {choices.kinds.map((k) => (
                <option key={k.kind} value={k.kind}>
                  {humanize(k.kind)} ({k.count.toLocaleString()})
                </option>
              ))}
            </select>
          </label>
          <label>
            Book
            <select value={params.get('book') || ''} onChange={(e) => change({ book: e.target.value })}>
              <option value="">Any book</option>
              {choices.books.map((b) => (
                <option key={b.book} value={b.book}>
                  {b.book} ({b.count.toLocaleString()})
                </option>
              ))}
            </select>
          </label>
          {kind === 'spell' && (
            <>
              <label>
                Spell list
                <select value={params.get('list') || ''} onChange={(e) => change({ list: e.target.value })}>
                  <option value="">Any class</option>
                  {choices.spellLists.map((l) => (
                    <option key={l.list} value={l.list}>
                      {humanize(spellListName(l.list))}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Spell level
                <select value={params.get('level') || ''} onChange={(e) => change({ level: e.target.value })}>
                  <option value="">Any level</option>
                  {SPELL_LEVELS.map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? '0 (cantrips and orisons)' : n}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {anyFilter && (
            <button type="button" className="link-button clear-filters" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      <Results
        params={params}
        results={results}
        onPage={(page) => {
          change({ page: page > 1 ? String(page) : '' });
          window.scrollTo(0, 0);
        }}
      />
    </>
  );
  return <Spread className="rules-spread" left={left} right={<RulesSide />} />;
}

/** The right-hand page: your bookmarks, or for visitors, what the library holds. */
function RulesSide() {
  const { user } = useAuth();
  const base = useRulesBase();
  if (user) return <BookmarkList />;
  return (
    <section>
      <h2>What’s in the library</h2>
      <p>
        More than 28,000 entries from the Pathfinder Roleplaying Game: spells, feats, classes, races, monsters, items and
        the core rules, all searchable by name or text.
      </p>
      <p className="muted">
        Try <Link to={`${base}?kind=spell&list=cleric&level=1`}>1st-level cleric spells</Link> or{' '}
        <Link to={`${base}?kind=feat&q=critical`}>feats about criticals</Link>.
      </p>
      <p>
        <Link to="/register">Make a free account</Link> to bookmark rules. Bookmarked rules, and any you open, still load
        with a bad connection.
      </p>
    </section>
  );
}

function Results({ params, results, onPage }) {
  const base = useRulesBase();
  const { data, error, loading, reload } = results;

  if (!params.get('q') && !params.get('kind') && !params.get('book')) {
    return (
      <div className="empty-state">
        <p className="lede">Search over 28,000 rules from the Pathfinder Reference Document.</p>
        <p className="muted">
          Try <Link to={`${base}?q=fireball`}>fireball</Link>, <Link to={`${base}?q=power%20attack`}>power attack</Link>, or{' '}
          <Link to={`${base}?kind=spell&list=wizard&level=1`}>1st-level wizard spells</Link>.
        </p>
      </div>
    );
  }
  if (loading) return <Loading label="Searching the library…" />;
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (data.total === 0) {
    return (
      <div className="empty-state">
        <p className="lede">No rules match that.</p>
        <p className="muted">
          {data.savedOnly
            ? 'Without a connection, only rules saved on this device can be searched. Rules you open or bookmark are saved for next time.'
            : 'Try fewer words, or clear a filter.'}
        </p>
      </div>
    );
  }

  const page = Math.floor(data.offset / data.limit) + 1;
  const pages = Math.ceil(data.total / data.limit);
  return (
    <section aria-label="Search results">
      <p className="muted results-count" aria-live="polite">
        {data.total.toLocaleString()} {data.total === 1 ? 'result' : 'results'}
        {pages > 1 && ` · page ${page} of ${pages.toLocaleString()}`}
        {data.savedOnly && ` · searching only the rules saved on this device`}
      </p>
      <ul className="rule-list">
        {data.results.map((r) => (
          <li key={r.id}>
            <Link to={`${base}/entry/${r.id}`} className="rule-name">
              {r.name}
            </Link>{' '}
            <span className="kind-badge">{humanize(r.kind)}</span>
            <span className="muted rule-book">{r.source_book}</span>
            {r.summary && <p className="rule-summary">{r.summary}</p>}
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav className="pager" aria-label="Result pages">
          <button type="button" className="button ghost small" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </button>
          <span className="muted">
            Page {page} of {pages.toLocaleString()}
          </span>
          <button type="button" className="button ghost small" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
