import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, saveRulesAhead } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { useRulesBase } from '../hooks/useRulesBase.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { humanize } from '../rules/ruleText.js';

/** The rules you've bookmarked, newest first. Shown beside the rules search. */
export default function BookmarkList() {
  const base = useRulesBase();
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
    <section aria-labelledby="bookmarks-heading">
      <h2 id="bookmarks-heading">Your bookmarks</h2>
      {loading ? (
        <Loading label="Finding your bookmarks…" />
      ) : error ? (
        <ErrorNote error={error} onRetry={reload} />
      ) : bookmarks.length === 0 ? (
        <p className="muted">Press ☆ Bookmark on any rule to keep it here. Bookmarked rules also open without a connection.</p>
      ) : (
        <>
          <ErrorNote error={removeError} />
          <ul className="rule-list compact">
            {bookmarks.map((b) => (
              <li key={b.id} className="bookmark-row">
                <div>
                  <Link to={`${base}/entry/${b.id}`} className="rule-name">
                    {b.name}
                  </Link>{' '}
                  <span className="kind-badge">{humanize(b.kind)}</span>
                  {b.summary && <p className="rule-summary">{b.summary}</p>}
                </div>
                <button type="button" className="link-button" onClick={() => remove(b.id)} aria-label={`Remove bookmark for ${b.name}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
