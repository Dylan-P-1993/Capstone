import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Spread } from '../components/Book.jsx';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import DiceTray from '../components/DiceTray.jsx';
import { characterPath } from '../paths.js';
import { ruleProps } from '../rules/ruleRef.js';
import { parseDice } from '../../../shared/pf1e/dice.js';
import { companionBases, EVOLUTIONS, EVOLUTION_BY_KEY, ENERGIES, TRICKS } from '../../../shared/pf1e/companions.js';
import { SKILLS } from '../../../shared/pf1e/skillNames.js';

const ABILITY_NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
const d20 = (modifier) => ({ count: 1, sides: 20, modifier });

function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        {value}
        {sub && <small>{sub}</small>}
      </dd>
    </div>
  );
}

/** An animal companion's, familiar's or eidolon's own sheet. Its numbers come from its master's level. */
export default function CompanionSheet() {
  const { characterId, companionId } = useParams();
  const { data, error, loading, reload, setData } = useApi(`/characters/${characterId}/companions/${companionId}`);
  const [actionError, setActionError] = useState(null);
  const navigate = useNavigate();
  const name = data?.companion?.name;
  useEffect(() => {
    if (name) document.title = `${name} · Grimoire`;
  }, [name]);

  if (loading) return <Loading />;
  if (error) return <Spread left={<ErrorNote error={error} onRetry={error.status === 404 ? undefined : reload} />} right={null} />;

  const { companion: c, master } = data;
  const sheetPath = characterPath(master);
  const canEdit = c.canEdit;
  // Saves a change and shows the sheet the server worked out.
  const save = async (body) => {
    setActionError(null);
    try {
      const res = await api(`/characters/${master.id}/companions/${c.id}`, { method: 'PATCH', body });
      setData(() => res);
    } catch (err) {
      setActionError(err);
    }
  };
  const saveBuild = (changes) => save({ build: { ...c.build, ...changes } });
  const remove = async () => {
    if (!window.confirm(`Delete ${c.name}? This can’t be undone.`)) return;
    try {
      await api(`/characters/${master.id}/companions/${c.id}`, { method: 'DELETE' });
      navigate(sheetPath, { state: { notice: `${c.name} was deleted.` } });
    } catch (err) {
      setActionError(err);
    }
  };

  const quickRolls = [
    {
      title: 'Combat and saves',
      rolls: [
        { label: 'Initiative', dice: d20(c.initiative) },
        { label: 'Fort save', dice: d20(c.saves.fortitude) },
        { label: 'Ref save', dice: d20(c.saves.reflex) },
        { label: 'Will save', dice: d20(c.saves.will) },
        { label: 'CMB', dice: d20(c.cmb) },
      ],
    },
    {
      title: 'Attacks',
      rolls: c.attacks.flatMap((a) => {
        const damage = parseDice(a.damage);
        return [{ label: `${a.name} attack`, dice: d20(a.bonus) }, ...(damage ? [{ label: `${a.name} damage`, dice: damage }] : [])];
      }),
    },
  ];
  const pickRolls = [
    ...Object.entries(c.mods).map(([ab, m]) => ({ label: `${ABILITY_NAMES[ab]} check`, dice: d20(m) })),
    ...c.skills.map((k) => ({ label: k.name, dice: d20(k.total) })),
  ];

  const left = (
    <article className="sheet companion-sheet" aria-labelledby="companion-name">
      <p className="eyebrow">
        <Link to={sheetPath}>Back to {master.name}</Link>
      </p>
      <header className="sheet-header">
        <div>
          <h1 className="sheet-name" id="companion-name">{c.name}</h1>
          <p className="muted">
            {c.kindName} · <span {...ruleProps({ id: c.base.entryId })}>{c.base.name}</span> · {c.size} {c.type} · {master.name}’s, as level {c.level}
            {c.from.length > 0 && ` (${c.from.join(', ')}${c.levelBonus ? `, ${signed(c.levelBonus)}` : ''})`}
          </p>
        </div>
      </header>
      <ErrorNote error={actionError} />
      {c.warnings.length > 0 && (
        <ul className="warnings">
          {c.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
      <section className="abilities" aria-label="Ability scores">
        {Object.entries(c.abilities).map(([ab, score]) => (
          <div className="ability" key={ab}>
            <abbr title={ABILITY_NAMES[ab]}>{ab.toUpperCase()}</abbr>
            <span className="score">{score ?? '—'}</span>
            <span className="mod">{signed(c.mods[ab])}</span>
          </div>
        ))}
      </section>
      <section className="vitals" aria-label="Health and defenses">
        <CompanionHp hp={c.hp} canEdit={canEdit} onChange={save} />
        <dl className="stat-row">
          <Stat label="AC" value={c.ac.total} sub={`touch ${c.ac.touch} · flat ${c.ac.flatFooted}`} />
          <Stat label="Init" value={signed(c.initiative)} />
          <Stat label="BAB" value={signed(c.bab)} />
          <Stat label="CMB" value={signed(c.cmb)} sub={`CMD ${c.cmd}`} />
          <Stat label="HD" value={c.hd} sub={c.kind === 'eidolon' ? 'd10' : 'd8'} />
        </dl>
        <dl className="stat-row">
          <Stat label="Fort" value={signed(c.saves.fortitude)} />
          <Stat label="Ref" value={signed(c.saves.reflex)} />
          <Stat label="Will" value={signed(c.saves.will)} />
        </dl>
        <p className="small"><strong>Speed</strong> {c.speed} · <strong>Senses</strong> {c.senses.join(', ') || '—'}</p>
        {c.resist.length > 0 && <p className="small"><strong>Resist</strong> {c.resist.join(', ')}</p>}
      </section>
      <CompanionSkills c={c} canEdit={canEdit} onSave={(skills) => saveBuild({ skills })} />
      <section>
        <h2>Notes</h2>
        {canEdit ? (
          <textarea
            className="companion-notes" defaultValue={c.notes} rows={3} aria-label="Notes"
            onBlur={(e) => e.target.value !== c.notes && save({ notes: e.target.value })}
          />
        ) : <p>{c.notes || <span className="muted">No notes.</span>}</p>}
      </section>
    </article>
  );

  const right = (
    <div className="sheet">
      <DiceTray title="Quick rolls" quickRolls={quickRolls} pickRolls={pickRolls} />
      <section>
        <h2>Attacks</h2>
        <table className="table">
          <thead><tr><th>Attack</th><th>Bonus</th><th>Damage</th></tr></thead>
          <tbody>
            {c.attacks.map((a) => (
              <tr key={a.name}>
                <td>{a.name}{a.or && <div className="muted small">or {a.or}</div>}</td>
                <td>{signed(a.bonus)}</td>
                <td>{a.damage || '—'}{a.rider && <div className="muted small">plus {a.rider}</div>}</td>
              </tr>
            ))}
            {!c.attacks.length && <tr><td colSpan="3" className="muted">No attacks.</td></tr>}
          </tbody>
        </table>
      </section>
      <section>
        <h2>Special abilities</h2>
        <ul className="companion-special">
          {c.special.map((s) => <li key={s}>{s[0].toUpperCase() + s.slice(1)}</li>)}
          {c.abilityNotes.map((n) => <li key={n} className="small">{n}</li>)}
        </ul>
      </section>
      {c.kind === 'eidolon' && <Evolutions c={c} canEdit={canEdit} onSave={saveBuild} />}
      <Feats c={c} canEdit={canEdit} onSave={(feats) => saveBuild({ feats })} />
      {c.increases.at.length > 0 && <Increases c={c} canEdit={canEdit} onSave={(increases) => saveBuild({ increases })} />}
      {c.tricks && <Tricks c={c} canEdit={canEdit} onSave={(tricks) => saveBuild({ tricks })} />}
      {canEdit && <Setup c={c} onSave={save} onSaveBuild={saveBuild} onDelete={remove} />}
    </div>
  );

  return <Spread className="sheet-spread" left={left} right={right} />;
}

/** Hit points, with damage and heal buttons. */
function CompanionHp({ hp, canEdit, onChange }) {
  const [amount, setAmount] = useState('');
  const n = Number.parseInt(amount, 10);
  const go = (key) => {
    if (!(n > 0)) return;
    onChange({ [key]: n });
    setAmount('');
  };
  return (
    <div className="hp-box">
      <p className="hp-line"><strong>HP</strong> <span aria-label="Current hit points">{hp.current}</span> / {hp.max}{hp.current < 0 && <span className="warn-text"> dying</span>}</p>
      {canEdit && (
        <div className="hp-controls">
          <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount of damage or healing" />
          <button type="button" className="button small" onClick={() => go('damage')}>Damage</button>
          <button type="button" className="button small ghost" onClick={() => go('heal')}>Heal</button>
          {hp.current < hp.max && <button type="button" className="link-button small" onClick={() => onChange({ hpCurrent: hp.max })}>Full</button>}
        </div>
      )}
    </div>
  );
}

/** Skills, with boxes for ranks while editing. */
function CompanionSkills({ c, canEdit, onSave }) {
  const [ranks, setRanks] = useState(null);
  const [adding, setAdding] = useState('');
  const editing = ranks !== null;
  const listed = editing ? [...new Set([...c.skills.map((k) => k.name), ...Object.keys(ranks)])].sort() : c.skills.map((k) => k.name);
  const spent = editing ? Object.values(ranks).reduce((t, r) => t + (Number(r) || 0), 0) : c.skillRanks.spent;
  return (
    <section>
      <h2>Skills</h2>
      {c.skillRanks.available !== null && <p className="small muted">{spent} of {c.skillRanks.available} ranks spent · no more than {c.hd} in one skill</p>}
      {c.kind === 'familiar' && <p className="small muted">A familiar uses its master’s ranks when they’re better than its own.</p>}
      <table className="table compact">
        <thead><tr><th>Skill</th><th>Ranks</th><th>Total</th></tr></thead>
        <tbody>
          {listed.map((name) => {
            const k = c.skills.find((x) => x.name === name);
            return (
              <tr key={name}>
                <td>{name}{k?.classSkill && <span className="muted small"> · class</span>}</td>
                <td>
                  {editing ? (
                    <input type="number" min="0" max={c.hd} value={ranks[name] ?? ''} aria-label={`${name} ranks`}
                      onChange={(e) => setRanks({ ...ranks, [name]: e.target.value === '' ? '' : Math.max(0, Math.min(c.hd, Number.parseInt(e.target.value, 10) || 0)) })} />
                  ) : k?.ranks || '—'}
                </td>
                <td>{k ? signed(k.total) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {canEdit && !editing && c.kind !== 'familiar' && (
        <button type="button" className="button small ghost" onClick={() => setRanks({ ...(c.build.skills || {}) })}>Edit ranks</button>
      )}
      {editing && (
        <div className="inline-form">
          <select value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Skill to add">
            <option value="">Add a skill…</option>
            {SKILLS.filter((n) => !listed.includes(n)).map((n) => <option key={n}>{n}</option>)}
          </select>
          <button type="button" className="button small ghost" disabled={!adding} onClick={() => { setRanks({ ...ranks, [adding]: 1 }); setAdding(''); }}>Add</button>
          <button type="button" className="button small" onClick={() => { onSave(Object.fromEntries(Object.entries(ranks).map(([n, r]) => [n, Number(r) || 0]).filter(([, r]) => r > 0))); setRanks(null); }}>Save ranks</button>
          <button type="button" className="link-button small" onClick={() => setRanks(null)}>Cancel</button>
        </div>
      )}
    </section>
  );
}

/** Feats, typed in by name: the ones that change numbers (Weapon Finesse, Dodge, Toughness…) are worked in. */
function Feats({ c, canEdit, onSave }) {
  const [adding, setAdding] = useState('');
  const own = c.build.feats || [];
  const fromBase = c.feats.slice(0, c.feats.length - own.length);
  return (
    <section>
      <h2>Feats</h2>
      {c.featSlots !== null && <p className="small muted">{own.length} of {c.featSlots}</p>}
      <ul className="feat-list">
        {fromBase.map((f) => <li key={`base-${f}`}>{f} <span className="muted small">· its own</span></li>)}
        {own.map((f, i) => (
          <li key={`${f}-${i}`}>
            {f}
            {canEdit && <> <button type="button" className="link-button small" aria-label={`Remove ${f}`} onClick={() => onSave(own.filter((_, j) => j !== i))}>Remove</button></>}
          </li>
        ))}
        {!c.feats.length && <li className="muted">No feats yet.</li>}
      </ul>
      {canEdit && (
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (adding.trim()) { onSave([...own, adding.trim()]); setAdding(''); } }}>
          <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Feat name, like Power Attack" aria-label="Feat to add" maxLength={60} list="companion-feats" />
          <datalist id="companion-feats">
            {['Acrobatic', 'Agile Maneuvers', 'Dodge', 'Endurance', 'Great Fortitude', 'Improved Initiative', 'Improved Natural Armor', 'Improved Natural Attack',
              'Iron Will', 'Lightning Reflexes', 'Mobility', 'Multiattack', 'Power Attack', 'Run', 'Skill Focus (Perception)', 'Skill Focus (Stealth)',
              'Spring Attack', 'Stealthy', 'Toughness', 'Weapon Finesse', 'Weapon Focus (bite)'].map((f) => <option key={f} value={f} />)}
          </datalist>
          <button type="submit" className="button small ghost">Add feat</button>
        </form>
      )}
    </section>
  );
}

/** The +1 ability score increases the table gives at certain levels. */
function Increases({ c, canEdit, onSave }) {
  const picks = c.build.increases || [];
  return (
    <section>
      <h2>Ability score increases</h2>
      <ul className="plain-list">
        {c.increases.at.map((lv, i) => (
          <li key={lv}>
            {lv}th level: {canEdit ? (
              <select value={picks[i] || ''} aria-label={`Ability increase at level ${lv}`}
                onChange={(e) => { const next = [...picks]; next[i] = e.target.value; onSave(next.filter(Boolean)); }}>
                <option value="">Pick an ability</option>
                {Object.entries(ABILITY_NAMES).map(([k, n]) => <option key={k} value={k}>{n} +1</option>)}
              </select>
            ) : (picks[i] ? `${ABILITY_NAMES[picks[i]]} +1` : 'not picked')}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Tricks an animal knows, with how many more it can learn. */
function Tricks({ c, canEdit, onSave }) {
  const { picked, used, limit, bonus } = c.tricks;
  return (
    <section>
      <h2>Tricks</h2>
      <p className="small muted">{used} known{limit !== null && ` of ${limit}`} · {bonus} bonus trick{bonus === 1 ? '' : 's'} from its level</p>
      <ul className="trick-list">
        {TRICKS.map((t) => (
          <li key={t}>
            <label>
              <input type="checkbox" checked={picked.includes(t)} disabled={!canEdit}
                onChange={() => onSave(picked.includes(t) ? picked.filter((x) => x !== t) : [...picked, t])} />
              {' '}{t}{t === 'Attack (any creature)' && <span className="muted small"> (counts as 2)</span>}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** An eidolon's evolutions: what's bought from the pool, and a menu to buy more. */
function Evolutions({ c, canEdit, onSave }) {
  const [key, setKey] = useState('');
  const [choice, setChoice] = useState('');
  const picked = c.build.evolutions || [];
  const ev = EVOLUTION_BY_KEY[key];
  const choices = ev?.choose === 'ability' ? Object.keys(ABILITY_NAMES) : ev?.choose === 'energy' ? ENERGIES : ev?.choose === 'skill' ? SKILLS
    : ev?.choose === 'limbs' ? ['arms', 'legs'] : ev?.choose === 'attack' ? c.attacks.map((a) => a.name.replace(/^\d+ /, '')) : null;
  const add = () => {
    if (!ev || (choices && !choice)) return;
    onSave({ evolutions: [...picked, { key, ...(choice && { choice }) }] });
    setKey('');
    setChoice('');
  };
  return (
    <section>
      <h2>Evolutions</h2>
      <p className="small muted">{c.pool.spent} of {c.pool.size} evolution points spent</p>
      <ul className="feat-list">
        {picked.map((e, i) => (
          <li key={`${e.key}-${i}`}>
            {EVOLUTION_BY_KEY[e.key]?.name}{e.choice && ` (${ABILITY_NAMES[e.choice] || e.choice})`} <span className="muted small">· {EVOLUTION_BY_KEY[e.key]?.cost} pt</span>
            {canEdit && <> <button type="button" className="link-button small" aria-label={`Remove ${EVOLUTION_BY_KEY[e.key]?.name}`} onClick={() => onSave({ evolutions: picked.filter((_, j) => j !== i) })}>Remove</button></>}
          </li>
        ))}
        {!picked.length && <li className="muted">None bought yet.</li>}
      </ul>
      {canEdit && (
        <div className="inline-form">
          <select value={key} onChange={(e) => { setKey(e.target.value); setChoice(''); }} aria-label="Evolution to add">
            <option value="">Add an evolution…</option>
            {[1, 2, 3, 4].map((cost) => (
              <optgroup key={cost} label={`${cost}-point evolutions`}>
                {EVOLUTIONS.filter((e) => e.cost === cost).map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
              </optgroup>
            ))}
          </select>
          {choices && (
            <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label={`${ev.name}: pick one`}>
              <option value="">Pick one…</option>
              {choices.map((o) => <option key={o} value={o}>{ABILITY_NAMES[o] || o}</option>)}
            </select>
          )}
          <button type="button" className="button small ghost" onClick={add} disabled={!ev || (choices && !choice)}>Add evolution</button>
        </div>
      )}
    </section>
  );
}

/** Name, kind of creature, extra levels and deleting. */
function Setup({ c, onSave, onSaveBuild, onDelete }) {
  return (
    <section className="companion-setup">
      <h2>Setup</h2>
      <label className="inline-label">Name <input defaultValue={c.name} maxLength={60} onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && onSave({ name: e.target.value })} /></label>
      <label className="inline-label">{c.kind === 'eidolon' ? 'Base form' : 'Creature'}{' '}
        <select value={c.base.key} onChange={(e) => onSave({ base: e.target.value })}>
          {companionBases(c.kind).map((b) => <option key={b.key} value={b.key}>{b.name}{b.book && b.book !== 'Core Rulebook' ? ` (${b.book})` : ''}</option>)}
        </select>
      </label>
      <label className="inline-label">Extra levels <input type="number" min="-20" max="20" defaultValue={c.levelBonus}
        onBlur={(e) => Number(e.target.value) !== c.levelBonus && onSave({ levelBonus: Number(e.target.value) || 0 })} />
      </label>
      <p className="small muted">For feats like Boon Companion, or anything else that changes its level.</p>
      {c.kind === 'eidolon' && (
        <>
          <label className="inline-label">Subtype <input defaultValue={c.build.subtype || ''} maxLength={40} placeholder="Angel, demon, protean…"
            onBlur={(e) => e.target.value !== (c.build.subtype || '') && onSaveBuild({ subtype: e.target.value })} /></label>
          <label className="inline-label">Extra class skills (4)
            <select multiple value={c.build.classSkills || []} aria-label="Extra class skills"
              onChange={(e) => onSaveBuild({ classSkills: [...e.target.selectedOptions].map((o) => o.value).slice(0, 4) })}>
              {SKILLS.map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
        </>
      )}
      <button type="button" className="button ghost small" onClick={onDelete}>Delete {c.name}</button>
    </section>
  );
}
