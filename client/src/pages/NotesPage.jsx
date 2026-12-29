import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { Spread } from '../components/Book.jsx';

const NEW = 'new';
/** When a note was saved: "Today, 6:23 PM", "Yesterday, 9:10 AM", or the date for anything older. */
function when(iso) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(undefined, { timeStyle: 'short' });
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** My private notes: a list on the left page and the open note on the right. Inside a campaign, that campaign's notes; in my own book, personal ones. */
export default function NotesPage() {
  const { id } = useParams();
  const apiBase = id ? `/campaigns/${id}/notes` : '/notes';
  const list = useApi(apiBase);
  const [selectedId, setSelectedId] = useState(null);
  const notes = list.data?.notes || [];
  // With lots of notes, a search box narrows the list by title or words in the note.
  const [find, setFind] = useState('');
  const words = find.trim().toLowerCase();
  const shown = words ? notes.filter((n) => `${n.title} ${n.body || ''}`.toLowerCase().includes(words)) : notes;
  // True while the open note has changes that aren't saved yet.
  const unsaved = useRef(false);
  const open = (noteId) => {
    if (noteId === selectedId) return;
    if (unsaved.current && !window.confirm('This note has unsaved changes. Leave it without saving?')) return;
    unsaved.current = false;
    setSelectedId(noteId);
  };

  // Open the newest note, or a blank one if there are none yet.
  useEffect(() => {
    if (selectedId === null && list.data) setSelectedId(list.data.notes[0]?.id ?? NEW);
  }, [list.data, selectedId]);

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
    <Spread
      className="notes-page"
      left={
        <>
          <p className="eyebrow">{id ? 'This campaign · only you can see these' : 'Your own notes · only you can see these'}</p>
          <div className="title-row">
            <h1 className="title small">Notes</h1>
            <button type="button" className="button small" onClick={() => open(NEW)}>
              New note
            </button>
          </div>
          {list.loading && <Loading />}
          <ErrorNote error={list.error} onRetry={list.reload} />
          {notes.length > 5 && (
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search your notes" aria-label="Search your notes" className="note-search" />
          )}
          {words && !shown.length && <p className="muted small">No notes have “{find.trim()}” in them.</p>}
          <ul className="note-list">
            {shown.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={`encounter-link ${n.id === selectedId ? 'chosen' : ''}`}
                  aria-current={n.id === selectedId ? 'true' : undefined}
                  onClick={() => open(n.id)}
                >
                  <span className="encounter-name">{n.title}</span>
                  {n.body && <span className="note-preview">{n.body}</span>}
                  <span className="small muted">{when(n.updatedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
          {list.data && !notes.length && (
            <p className="muted small">Jot down names, clues, loot and ideas so you remember them next session.</p>
          )}
        </>
      }
      right={
        list.data && (selected || selectedId === NEW) ? (
          <NoteForm key={selected?.id ?? NEW} apiBase={apiBase} note={selected} onSaved={saved} onDeleted={removed}
            onUnsaved={(dirty) => { unsaved.current = dirty; }} />
        ) : null
      }
    />
  );
}

/** The title and body of one note, with Save and Delete. A missing note means a new one. */
function NoteForm({ apiBase, note, onSaved, onDeleted, onUnsaved }) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const changed = title !== (note?.title ?? '') || body !== (note?.body ?? '');
  const form = useRef(null);

  // Tells the list about unsaved changes, and warns before closing the tab with some.
  useEffect(() => {
    onUnsaved(changed);
    if (!changed) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed, onUnsaved]);

  // Ctrl+S (or Cmd+S on a Mac) saves the note instead of saving the web page.
  const saveKey = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (changed && !busy) form.current.requestSubmit();
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const path = note ? `${apiBase}/${note.id}` : apiBase;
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
      await api(`${apiBase}/${note.id}`, { method: 'DELETE' });
      onDeleted(note.id);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <form className="form note-form" onSubmit={save} onKeyDown={saveKey} ref={form}>
      <label>
        Title
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          autoFocus={!note}
          placeholder="Like Session 2 recap"
        />
      </label>
      <label>
        Note
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000} rows={16} />
        {/* Near the limit, it says how much room is left. */}
        {body.length > 18000 && <small>{body.length.toLocaleString('en-US')} of 20,000 characters</small>}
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
        <span className="muted small push-right" role="status" title="Ctrl+S saves">
          {savedAt && !changed ? 'Saved' : changed && note ? 'Unsaved changes' : ''}
        </span>
      </div>
    </form>
  );
}
