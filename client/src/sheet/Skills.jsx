import { useState } from 'react';
import { api } from '../api.js';
import { ruleProps } from '../rules/ruleRef.js';
import { mathProps } from './math.js';
import { KindSkillInput } from '../creator/choices.jsx';
import { AddTraitLink } from './CustomTraits.jsx';

const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/**
 * The Skills table, with an Edit ranks button for the owner and the GM to fix mistakes.
 * While editing, each skill has a box for its ranks and the count of ranks spent updates as you type.
 */
export default function Skills({ ch, onCharacter }) {
  const s = ch.sheet;
  const [ranks, setRanks] = useState(null);
  const [adding, setAdding] = useState('');
  // Changing the key clears the add box after a skill is added.
  const [addKey, setAddKey] = useState(0);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const editing = ranks !== null;
  const start = () => {
    setRanks(Object.fromEntries(s.skills.filter((k) => k.ranks).map((k) => [k.name, k.ranks])));
    setError(null);
  };
  const spent = editing ? Object.values(ranks).reduce((t, r) => t + (Number(r) || 0), 0) : s.skillRanks.spent;
  const setOne = (name, value) => setRanks({ ...ranks, [name]: value === '' ? '' : Math.max(0, Math.min(s.level, Number.parseInt(value, 10) || 0)) });
  // A Craft, Perform or Profession skill the sheet doesn't list yet, like Craft (bows).
  const addKind = () => {
    if (!adding || /\(\s*\)$/.test(adding) || adding in ranks) return;
    setRanks({ ...ranks, [adding]: 1 });
    setAdding('');
    setAddKey(addKey + 1);
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const skills = Object.fromEntries(Object.entries(ranks).map(([n, r]) => [n, Number(r) || 0]).filter(([, r]) => r > 0));
      const res = await api(`/characters/${ch.id}/skills`, { method: 'PATCH', body: { skills } });
      onCharacter(res.character);
      setRanks(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  // Skills added while editing aren't on the sheet yet, so they get their own rows.
  const extra = editing ? Object.keys(ranks).filter((n) => !s.skills.some((k) => k.name === n)) : [];

  return (
    <section className="skills-section">
      <h2>
        Skills{' '}
        <span className={`small ${spent > s.skillRanks.available ? 'error-note' : 'muted'}`}>
          ({spent} of <span {...mathProps('Skill ranks available', s.math?.skillRanks)}>{s.skillRanks.available}</span> ranks)
        </span>
        {/* Ranks not spent yet are easy to forget, so they're called out. */}
        {spent < s.skillRanks.available && <span className="small ranks-left"><span {...(editing ? {} : mathProps('Skill ranks left to spend', s.math?.skillRanksLeft))}>{s.skillRanks.available - spent}</span> to spend</span>}
        {ch.canEdit && !editing && (
          <button type="button" className="link-button small" onClick={start}>Edit ranks</button>
        )}
      </h2>
      {editing && <p className="muted small">Up to {s.level} rank{s.level === 1 ? '' : 's'} in each skill (your level).</p>}
      <table className="table skills">
        <thead>
          <tr>
            <th>Skill</th>
            <th>Total</th>
            <th>Ranks</th>
          </tr>
        </thead>
        <tbody>
          {s.skills.map((k) => (
            <tr key={k.name} className={k.usable || editing ? '' : 'unusable'}>
              <td>
                {k.classSkill && <span className="class-skill" title="Class skill">●</span>}{' '}
                <span {...ruleProps({ kind: 'skill', name: k.name })}>{k.name}</span> <span className="muted small">{k.ability}</span>
              </td>
              <td {...(k.usable ? mathProps(k.name, k.math, true) : {})}>{k.usable ? signed(k.total) : <span title="Needs at least one rank">—</span>}</td>
              <td>
                {editing ? (
                  <input type="number" min="0" max={s.level} inputMode="numeric" className="count rank-input" aria-label={`${k.name} ranks`}
                    value={ranks[k.name] ?? ''} placeholder="0" onChange={(e) => setOne(k.name, e.target.value)} />
                ) : (k.ranks || '')}
              </td>
            </tr>
          ))}
          {extra.map((n) => (
            <tr key={n}>
              <td>{n} <span className="muted small">new</span></td>
              <td />
              <td>
                <input type="number" min="0" max={s.level} inputMode="numeric" className="count rank-input" aria-label={`${n} ranks`}
                  value={ranks[n]} onChange={(e) => setOne(n, e.target.value)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editing && (
        <div className="skill-edit">
          <div className="add-row">
            <KindSkillInput key={addKey} value={adding} onChange={setAdding} label="Add a skill" />
            <button type="button" className="button small ghost" onClick={addKind} disabled={!adding}>Add</button>
          </div>
          {error && <p className="error-note" role="alert">{error}</p>}
          <div className="add-row">
            <button type="button" className="button small" onClick={save} disabled={busy}>Save ranks</button>
            <button type="button" className="link-button" onClick={() => setRanks(null)} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}
      <p className="small muted skills-key">
        <span className="class-skill" aria-hidden="true">●</span> class skill · — needs at least one rank
        {ch.canEdit && <> · <AddTraitLink>Make another skill a class skill</AddTraitLink></>}
      </p>
    </section>
  );
}
