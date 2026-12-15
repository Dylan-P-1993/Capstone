import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, saveRulesAhead } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { humanize } from '../rules/ruleText.js';

/** The rules you've bookmarked, newest first. */
export default function Bookmarks() {
  const { data, setData, error, loading, reload } = useApi('/bookmarks');
  const [removeError, setRemoveError] = useState(null);
  const bookmarks = data?.bookmarks;

  // Save every bookmarked rule, so they all open even without a connection.
  useEffect(() => {
    if (bookmarks) saveRulesAhead(bookmarks.map((b) => b.id));
  }, [bookmarks]);

  const remove = async (id) => {
    setRemoveError(null);
    try {
      await api(`/bookmarks/${id}`, { method: 'DELETE' });
      setData((d) => ({ bookmarks: d.bookmarks.filter((b) => b.id !== id) }));
    } catch (err) {
      setRemoveError(err);
    }
  };

  return (
    <div className="book single">
      <div className="page">
        <p className="eyebrow">
          <Link to="/rules">Rules library</Link>
        </p>
        <h1 className="title small">Your bookmarks</h1>

        {loading ? (
          <Loading label="Finding your bookmarks…" />
        ) : error ? (
          <ErrorNote error={error} onRetry={reload} />
        ) : data.bookmarks.length === 0 ? (
          <div className="empty-state">
            <p className="lede">No bookmarks yet.</p>
            <p className="muted">
              Press ☆ Bookmark on any rule to keep it here. <Link to="/rules">Search the rules</Link>
            </p>
          </div>
        ) : (
          <>
            <ErrorNote error={removeError} />
            <ul className="rule-list">
              {data.bookmarks.map((b) => (
                <li key={b.id} className="bookmark-row">
                  <div>
                    <Link to={`/rules/entry/${b.id}`} className="rule-name">
                      {b.name}
                    </Link>{' '}
                    <span className="kind-badge">{humanize(b.kind)}</span>
                    <span className="muted rule-book">{b.source_book}</span>
                    {b.summary && <p className="rule-summary">{b.summary}</p>}
                  </div>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => remove(b.id)}
                    aria-label={`Remove bookmark for ${b.name}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
