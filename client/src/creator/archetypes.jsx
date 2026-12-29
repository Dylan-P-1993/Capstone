import { useState } from 'react';
import { Link } from 'react-router-dom';
import { clashWith } from '../../../shared/pf1e/archetypes.js';
import { useAskGm } from './askGm.js';

const ordinal = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

/**
 * Archetypes for one class in the creator: the ones picked, and a list to pick from with what each replaces.
 * Two archetypes that replace the same feature can't both be picked.
 */
export default function ArchetypePicker({ cls, build, update }) {
  const askGm = useAskGm();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const all = cls.archetypes || [];
  if (!all.length) return null;
  const ids = build.choices.archetypes?.[cls.id] || [];
  const picked = all.filter((a) => ids.includes(a.id));
  const set = (next) => update({ choices: { ...build.choices, archetypes: { ...(build.choices.archetypes || {}), [cls.id]: next } } });
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = all.filter((a) => words.every((w) => a.name.toLowerCase().includes(w)));

  return (
    <div className="archetype-picker">
      <p className="small">
        <strong>Archetype:</strong> {picked.length ? picked.map((a) => a.name).join(', ') : <span className="muted">none</span>}{' '}
        <button type="button" className="link-button" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Done' : picked.length ? 'Change' : `Pick one (${all.length} for ${cls.name.toLowerCase()}s)`}
        </button>
      </p>
      {open && (
        <div className="archetype-list">
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Search ${cls.name.toLowerCase()} archetypes`} aria-label="Search archetypes" />
          <p className="muted small">Each archetype swaps some class features for its own. You can take more than one if they don’t replace the same feature.{askGm}</p>
          <ul>
            {shown.map((a) => {
              const on = ids.includes(a.id);
              const clash = !on && clashWith(a, picked);
              return (
                <li key={a.id} className={on ? 'chosen' : ''}>
                  <label className="checkbox">
                    <input type="checkbox" checked={on} disabled={Boolean(clash)}
                      onChange={(e) => set(e.target.checked ? [...ids, a.id] : ids.filter((x) => x !== a.id))} />
                    <span>
                      <span className="choice-name">{a.name}</span> <small className="muted">· {a.book}</small>
                      {clash && <small className="muted"> · replaces the same thing as {clash.name}</small>}
                    </span>
                  </label>
                  {a.summary && <p className="small">{a.summary}</p>}
                  {a.features.length > 0 ? (
                    <ul className="archetype-features small">
                      {a.features.map((f, i) => (
                        <li key={`${i}-${f.name}`}>
                          <strong>{f.name}</strong>{f.level ? ` (${ordinal(f.level)})` : ''}
                          {f.replaces.length > 0 && <span className="muted"> · replaces {f.replaces.join(', ')}</span>}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted small">Its features aren’t listed here; read them in the rules.</p>
                  )}
                  <Link to={`/rules/entry/${a.id}`} target="_blank" className="small">Read the {a.name} rules</Link>
                </li>
              );
            })}
            {!shown.length && <li className="muted">No archetypes match.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
