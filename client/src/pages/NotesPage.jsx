import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';

const NEW = 'new';
const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** My private notes for one campaign: a list on the left and the open note on the right. */
export default function NotesPage() {
  const { id } = useParams();
  const campaign = useApi(`/campaigns/${id}`);
  const list = useApi(`/campaigns/${id}/notes`);
  const [selectedId, setSelectedId] = useState(null);
  const notes = list.data?.notes || [];

  // Open the newest note, or a blank one if there are none yet.
  useEffect(() => {
    if (selectedId === null && list.data) setSelectedId(list.data.notes[0]?.id ?? NEW);
  }, [list.data, selectedId]);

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

  const info = campaign.data.campaign;
  const selected = notes.find((n) => n.id === selectedId) || null;

  // Puts a saved note at the top of the list, since it's now the most recently edited.
  const saved = (note) => {
    list.setData((d) => ({ notes: [note, ...d.notes.filter((n) => n.id !== note.id)] }));
    setSelectedId(note.id);
  };
  const removed = (noteId) => {
    const rest = notes.filter((n) => n.id !== noteId);
    list.setData(() => ({ notes: rest }));
    setSelectedId(rest[0]?.id ?? NEW);
  };

  return (
    <div className="book">
      <div className="page notes-page">
        <p className="eyebrow">
          <Link to={`/campaigns/${info.id}`}>{info.name}</Link> · Only you can see these
        </p>
        <div className="title-row">
          <h1 className="title small">Notes</h1>
          <button type="button" className="button small" onClick={() => setSelectedId(NEW)}>
            New note
          </button>
        </div>

        <div className="notes">
          <aside className="note-list" aria-label="Your notes">
            {list.loading && <Loading />}
            <ErrorNote error={list.error} onRetry={list.reload} />
            <ul>
              {notes.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`encounter-link ${n.id === selectedId ? 'chosen' : ''}`}
                    aria-current={n.id === selectedId ? 'true' : undefined}
                    onClick={() => setSelectedId(n.id)}
                  >
                    <span className="encounter-name">{n.title}</span>
                    <span className="small muted">{when(n.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {list.data && !notes.length && (
              <p className="muted small">Jot down names, clues and loot so you remember them next session.</p>
            )}
          </aside>

          <section className="note-detail">
            {list.data && (selected || selectedId === NEW) && (
              <NoteForm
                key={selected?.id ?? NEW}
                campaignId={info.id}
                note={selected}
                onSaved={saved}
                onDeleted={removed}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

/** The title and body of one note, with Save and Delete. A missing note means a new one. */
function NoteForm({ campaignId, note, onSaved, onDeleted }) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const changed = title !== (note?.title ?? '') || body !== (note?.body ?? '');

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const path = note ? `/campaigns/${campaignId}/notes/${note.id}` : `/campaigns/${campaignId}/notes`;
      const data = await api(path, { method: note ? 'PATCH' : 'POST', body: { title, body } });
      setSavedAt(Date.now());
      onSaved(data.note);
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  const remove = async () => {
    if (!window.confirm(`Delete “${note.title}”? This can’t be undone.`)) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/campaigns/${campaignId}/notes/${note.id}`, { method: 'DELETE' });
      onDeleted(note.id);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <form className="form note-form" onSubmit={save}>
      <label>
        Title
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          autoFocus={!note}
          placeholder="Session 2 recap"
        />
      </label>
      <label>
        Note
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000} rows={16} />
      </label>
      <ErrorNote error={error} />
      <div className="button-row">
        <button className="button small" disabled={busy || (note && !changed)}>
          {note ? 'Save' : 'Create note'}
        </button>
        {note && (
          <button type="button" className="button ghost small" onClick={remove} disabled={busy}>
            Delete
          </button>
        )}
        <span className="muted small push-right" role="status">
          {savedAt && !changed ? 'Saved' : changed && note ? 'Unsaved changes' : ''}
        </span>
      </div>
    </form>
  );
}
