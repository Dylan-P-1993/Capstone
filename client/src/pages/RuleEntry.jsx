import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { Spread } from '../components/Book.jsx';
import { useRulesBase } from '../hooks/useRulesBase.js';
import { featuresByLevel, humanize, prepareBody, statRows } from '../rules/ruleText.js';
import { minusSigns } from '../../../shared/pf1e/words.js';

/** One rule: its stats, its text, where it sits in the book, and a bookmark button. */
export default function RuleEntry() {
  // Rule ids contain slashes, so the whole rest of the address is the id.
  const id = useParams()['*'];
  const base = useRulesBase();
  const { data, setData, error, loading, reload } = useApi(`/rules/entries/${id}`);

  if (loading) return <Loading />;
  if (error) {
    return (
      <Spread
        left={
          <>
            <ErrorNote error={error} onRetry={error.status === 404 ? undefined : reload} />
            <p>
              <Link to={base}>Back to the rules library</Link>
            </p>
          </>
        }
        right={null}
      />
    );
  }

  const { entry } = data;
  const setBookmarked = (bookmarked) => setData((d) => ({ entry: { ...d.entry, bookmarked } }));
  return <EntryView entry={entry} onBookmarked={setBookmarked} />;
}

function EntryView({ entry, onBookmarked }) {
  const base = useRulesBase();
  const navigate = useNavigate();
  const rows = useMemo(() => statRows(entry), [entry]);
  const levels = useMemo(() => featuresByLevel(entry), [entry]);
  const body = useMemo(() => prepareBody(entry.body_html), [entry.body_html]);
  // An address ending in #weapon-training scrolls to that part of the text, like a class feature, and marks it.
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const spot = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!spot) return;
    const heading = spot.previousElementSibling?.matches('h1, h2, h3, h4, h5, h6') ? spot.previousElementSibling : spot;
    heading.scrollIntoView({ block: 'start' });
    heading.classList.add('rule-spot');
    spot.classList.add('rule-spot');
  }, [hash, body]);
  // The browser tab shows the rule's name.
  useEffect(() => {
    document.title = `${entry.name} · Rules · Grimoire`;
  }, [entry.name]);

  // Links inside the rule text open in the app instead of reloading the whole page.
  const followLink = (e) => {
    const link = e.target.closest('a[href^="/"]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    // Inside a campaign, rule links stay in the campaign's Rules tab.
    navigate(link.getAttribute('href').replace(/^\/rules(?=[/?]|$)/, base));
  };

  const heading = (
    <>
      <nav className="eyebrow breadcrumbs" aria-label="Where this rule is">
        <Link to={base}>Rules library</Link>
        {entry.parent && (
          <>
            {' › '}
            <Link to={`${base}/entry/${entry.parent.id}`}>{entry.parent.name}</Link>
          </>
        )}
      </nav>
      <div className="title-row">
        <h1 className="title small">{entry.name}</h1>
        <BookmarkButton entry={entry} onChange={onBookmarked} />
      </div>
      <p className="muted entry-meta">
        <span className="kind-badge">{humanize(entry.kind)}</span>
        {entry.subtype && ` ${humanize(entry.subtype)} ·`} {entry.source_book}
      </p>
      {entry.summary && <p className="lede">{entry.summary}</p>}
    </>
  );

  const stats = rows.length > 0 && (
    <dl className="stat-block">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{typeof value === 'string' ? minusSigns(value) : value}</dd>
        </div>
      ))}
    </dl>
  );

  const features = levels.length > 0 && (
    <section aria-labelledby="features-heading">
      <h2 id="features-heading">Class features by level</h2>
      <table className="features-table">
        <thead>
          <tr>
            <th scope="col">Level</th>
            <th scope="col">Features</th>
          </tr>
        </thead>
        <tbody>
          {levels.map(([level, names]) => (
            <tr key={level}>
              <td>{level}</td>
              <td>{names.join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );

  // The rule text was cleaned when it was loaded into the database, and again by prepareBody.
  const text = <div className="rule-body" onClick={followLink} dangerouslySetInnerHTML={{ __html: body }} />;

  const children = entry.children.length > 0 && (
    <section aria-labelledby="children-heading">
      <h2 id="children-heading">In this section</h2>
      <ul className="rule-list compact">
        {entry.children.map((c) => (
          <li key={c.id}>
            <Link to={`${base}/entry/${c.id}`} className="rule-name">
              {c.name}
            </Link>{' '}
            <span className="kind-badge">{humanize(c.kind)}</span>
            {c.summary && <span className="muted"> — {c.summary}</span>}
          </li>
        ))}
      </ul>
    </section>
  );

  const attribution = <footer className="attribution">{entry.attribution}</footer>;

  // A rule with stats keeps them on the left page and its text on the right, like a printed stat block.
  // A rule that is all text starts on the left, with the entries inside it on the right.
  const hasStats = rows.length > 0 || levels.length > 0;
  return (
    <Spread
      className="rule-entry"
      left={<>{heading}{stats}{features}{!hasStats && text}</>}
      right={<>{hasStats && text}{children}{attribution}</>}
    />
  );
}

/** Adds or removes this rule from your bookmarks. */
function BookmarkButton({ entry, onChange }) {
  const { user } = useAuth();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  // Visitors can read every rule, but need an account to keep bookmarks.
  if (!user) {
    return (
      <div className="bookmark-control">
        <Link to="/login" state={{ from: location.pathname }} className="button small ghost">
          Log in to bookmark
        </Link>
      </div>
    );
  }

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/bookmarks/${entry.id}`, { method: entry.bookmarked ? 'DELETE' : 'PUT' });
      onChange(!entry.bookmarked);
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  return (
    <div className="bookmark-control">
      <button
        type="button"
        className={`button small ${entry.bookmarked ? '' : 'ghost'}`}
        aria-pressed={entry.bookmarked}
        onClick={toggle}
        disabled={busy}
      >
        {entry.bookmarked ? '★ Bookmarked' : '☆ Bookmark'}
      </button>
      <ErrorNote error={error} />
    </div>
  );
}
