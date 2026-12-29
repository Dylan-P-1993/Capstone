import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { characterPath } from '../paths.js';
import { ErrorNote } from '../components/Loading.jsx';
import { companionBases, COMPANION_KINDS } from '../../../shared/pf1e/companions.js';

/** The character's animal companions, familiars and eidolons, each a link to its own sheet, and a form to add one. */
export default function Companions({ ch }) {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ kind: 'animal', base: '', name: '' });
  const [error, setError] = useState(null);
  const list = ch.companions || [];
  if (!list.length && !ch.canEdit) return null;
  const bases = companionBases(form.kind);
  const add = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const { companion } = await api(`/characters/${ch.id}/companions`, { method: 'POST', body: form });
      navigate(`${characterPath(ch)}/companions/${companion.id}`);
    } catch (err) {
      setError(err);
    }
  };
  return (
    <section className="companions">
      <h2>Companions</h2>
      {!list.length && <p className="muted">No animal companion, familiar or eidolon yet.</p>}
      {list.length > 0 && <ul className="feat-list">
        {list.map((c) => (
          <li key={c.id}>
            <Link to={`${characterPath(ch)}/companions/${c.id}`}>{c.name}</Link>
            <span className="muted small"> · {COMPANION_KINDS[c.kind]}</span>
          </li>
        ))}
      </ul>}
      {ch.canEdit && !adding && <button type="button" className="button small ghost" onClick={() => setAdding(true)}>Add a companion</button>}
      {adding && (
        <form className="stack-form" onSubmit={add}>
          <label className="inline-label">Kind{' '}
            <select autoFocus value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value, base: '' })}>
              {Object.entries(COMPANION_KINDS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </label>
          <label className="inline-label">{form.kind === 'eidolon' ? 'Base form' : 'Creature'}{' '}
            <select value={form.base} onChange={(e) => setForm({ ...form, base: e.target.value })} required>
              <option value="">Pick one…</option>
              {bases.map((b) => <option key={b.key} value={b.key}>{b.name}{b.book && b.book !== 'Core Rulebook' ? ` (${b.book})` : ''}</option>)}
            </select>
          </label>
          <label className="inline-label">Name <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} required placeholder="Like Grey" /></label>
          <ErrorNote error={error} />
          <div>
            <button type="submit" className="button small">Add companion</button>{' '}
            <button type="button" className="link-button small" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}
