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
import { companionBases, EVOLUTIONS, EVOLUTION_BY_KEY, ENERGIES, ALIGNMENT_WORDS, EIDOLON_SUBTYPES, ELEMENTS, TRICKS, evolutionRules } from '../../../shared/pf1e/companions.js';
import { CONDITIONS, CONDITION_NAMES, addingCondition } from '../../../shared/pf1e/conditions.js';
import { ASPECT_NAMES } from '../../../shared/pf1e/animalFocus.js';
import { SKILLS } from '../../../shared/pf1e/skillNames.js';
import DailyUses from '../sheet/DailyUses.jsx';
import { mathProps } from '../sheet/math.js';
import { Listed } from '../sheet/parts.jsx';

const ABILITY_NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
const d20 = (modifier) => ({ count: 1, sides: 20, modifier });
// Attack names start with a capital where they're shown: "Bite", not "bite".
const upFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// What the table's special abilities do, in a few words.
const SPECIAL_TEXT = {
  link: { animal: 'handled as a free action or pushed as a move action, +4 on wild empathy and Handle Animal checks with it', eidolon: 'talks with its summoner mind to mind at any distance on the same plane' },
  'share spells': 'its master can cast spells that target “you” on it',
  evasion: 'no damage on a successful Reflex save for half',
  'improved evasion': 'no damage on a successful Reflex save, half on a failed one',
  devotion: '+4 morale bonus on Will saves against enchantment',
  multiattack: 'Multiattack with 3 or more natural attacks, or a second attack at −5 with fewer',
  'ability score increase': '+1 to an ability score (picked below)',
  darkvision: '60 ft.',
};
const specialText = (s, kind) => (typeof SPECIAL_TEXT[s] === 'object' ? SPECIAL_TEXT[s][kind] : SPECIAL_TEXT[s]);

/** One labeled number; math lets a right-click show what adds up to it (see sheet/math.js). */
function Stat({ label, value, sub, math }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        <span {...math}>{value}</span>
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
  // A number fixed by hand from its Show math popup sends back the whole sheet (see MathPopup.jsx).
  useEffect(() => {
    const onFixed = (e) => e.detail?.companion?.id === Number(companionId) && setData(() => e.detail);
    window.addEventListener('grimoire:fixed', onFixed);
    return () => window.removeEventListener('grimoire:fixed', onFixed);
  }, [companionId, setData]);
  useEffect(() => {
    if (name) document.title = `${name} · Grimoire`;
  }, [name]);

  if (loading) return <Loading />;
  if (error) return <Spread left={<ErrorNote error={error} onRetry={error.status === 404 ? undefined : reload} />} right={null} />;

  const { companion: c, master } = data;
  const sheetPath = characterPath(master);
  const canEdit = c.canEdit;
  // Where a number fixed by hand is saved, for whoever can change the sheet.
  const fixUrl = canEdit ? `/characters/${master.id}/companions/${c.id}/fixes` : undefined;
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

  // What makes each number, for right-clicking it.
  const cm = c.math || {};
  const quickRolls = [
    {
      title: 'Combat and saves',
      rolls: [
        { label: 'Initiative', dice: d20(c.initiative), math: cm.initiative },
        { label: 'Fort save', dice: d20(c.saves.fortitude), math: cm.saves?.fortitude },
        { label: 'Ref save', dice: d20(c.saves.reflex), math: cm.saves?.reflex },
        { label: 'Will save', dice: d20(c.saves.will), math: cm.saves?.will },
        { label: 'CMB', dice: d20(c.cmb), math: cm.cmb },
      ],
    },
    {
      title: 'Attacks',
      rolls: c.attacks.flatMap((a) => {
        const damage = parseDice(a.damage);
        return [{ label: `${upFirst(a.name)} attack`, dice: d20(a.bonus), math: a.math?.attack }, ...(damage ? [{ label: `${upFirst(a.name)} damage`, dice: damage, math: a.math?.damage }] : [])];
      }),
    },
  ];
  const pickRolls = [
    ...Object.entries(c.mods).map(([ab, m]) => ({ label: `${ABILITY_NAMES[ab]} check`, dice: d20(m) })),
    ...c.skills.map((k) => ({ label: k.name, dice: d20(k.total) })),
  ];

  const left = (
    <article className="sheet companion-sheet" aria-labelledby="companion-name" data-fix-url={fixUrl}>
      <p className="eyebrow">
        <Link to={sheetPath}>Back to {master.name}</Link>
      </p>
      <header className="sheet-header">
        <div>
          <h1 className="sheet-name" id="companion-name">{c.name}</h1>
          <p className="muted">
            {c.kindName}{c.unchained ? ' (unchained)' : ''}{c.subtype ? ` · ${c.subtype.name}` : ''} · <span {...ruleProps({ id: c.base.entryId })}>{c.base.name}</span> · {c.size} {c.type} · {master.name}’s, at level {c.level}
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
            <span className="score" {...mathProps(ABILITY_NAMES[ab], cm.abilities?.[ab])}>{score ?? '—'}</span>
            <span className="mod" {...mathProps(ABILITY_NAMES[ab], cm.abilities?.[ab])}>{signed(c.mods[ab])}</span>
          </div>
        ))}
      </section>
      <section className="vitals" aria-label="Health and defenses">
        <CompanionHp hp={c.hp} math={cm.hp} canEdit={canEdit} onChange={save} />
        <dl className="stat-row">
          <Stat label="AC" value={c.ac.total} math={mathProps('Armor Class', cm.ac?.total)}
            sub={<><span {...mathProps('Touch AC', cm.ac?.touch)}>touch {c.ac.touch}</span> · <span {...mathProps('Flat-footed AC', cm.ac?.flatFooted)}>flat {c.ac.flatFooted}</span></>} />
          <Stat label="Init" value={signed(c.initiative)} math={mathProps('Initiative', cm.initiative, true)} />
          <Stat label="BAB" value={signed(c.bab)} math={mathProps('Base attack bonus', cm.bab, true)} />
          <Stat label="CMB" value={signed(c.cmb)} math={mathProps('Combat maneuver bonus', cm.cmb, true)} sub={<span {...mathProps('Combat maneuver defense', cm.cmd)}>CMD {c.cmd}</span>} />
          <Stat label="HD" value={c.hd} sub={c.kind === 'eidolon' ? 'd10' : 'd8'} />
        </dl>
        <dl className="stat-row">
          <Stat label="Fort" value={signed(c.saves.fortitude)} math={mathProps('Fortitude save', cm.saves?.fortitude, true)} />
          <Stat label="Ref" value={signed(c.saves.reflex)} math={mathProps('Reflex save', cm.saves?.reflex, true)} />
          <Stat label="Will" value={signed(c.saves.will)} math={mathProps('Will save', cm.saves?.will, true)} />
        </dl>
        <p className="small"><strong>Speed</strong> <Listed text={c.speed} math={cm.speeds} keyOf={(p) => (/^\d/.test(p) ? 'land' : p.split(' ')[0])} title={(k) => (k === 'land' ? 'Speed (feet)' : `${k[0].toUpperCase()}${k.slice(1)} speed (feet)`)} />{c.reach && <> · <strong>Reach</strong> {c.reach} ft.</>} · <strong>Senses</strong> {c.senses.join(', ') || '—'}</p>
        <Defenses d={c.defenses} cm={cm} />
        <CompanionConditions c={c} canEdit={canEdit} onSave={(conditions) => saveBuild({ conditions })} />
        <DailyUses list={c.daily} canEdit={canEdit} onUsed={(a, used) => save({ daily: { key: a.key, used } })} />
        {c.focus?.most > 0 && <AnimalFocus c={c} canEdit={canEdit} onSave={(focus) => saveBuild({ focus })} />}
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
    <div className="sheet" data-fix-url={fixUrl}>
      <DiceTray title="Quick rolls" quickRolls={quickRolls} pickRolls={pickRolls} />
      <section>
        <h2>Attacks</h2>
        <table className="table">
          <thead><tr><th>Attack</th><th>Bonus</th><th>Damage</th></tr></thead>
          <tbody>
            {c.attacks.map((a) => (
              <tr key={a.name}>
                <td>{upFirst(a.name)}{a.secondary && <span className="muted small"> · secondary</span>}{a.or && <div className="muted small">or {a.or}</div>}{a.note && <div className="muted small">{a.note}</div>}</td>
                <td {...mathProps(`${upFirst(a.name)} attack`, a.math?.attack, true)}>{signed(a.bonus)}</td>
                <td><span {...mathProps(`${upFirst(a.name)} damage bonus`, a.math?.damage, true)}>{a.damage || '—'}</span>{a.rider && <div className="muted small">plus {a.rider}</div>}</td>
              </tr>
            ))}
            {!c.attacks.length && <tr><td colSpan="3" className="muted">No attacks.</td></tr>}
          </tbody>
        </table>
      </section>
      <section>
        <h2>Special abilities</h2>
        <ul className="companion-special">
          {c.special.map((s) => <li key={s}>{s[0].toUpperCase() + s.slice(1)}{specialText(s, c.kind) && <span className="muted small">: {specialText(s, c.kind)}</span>}</li>)}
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
function CompanionHp({ hp, math, canEdit, onChange }) {
  const [amount, setAmount] = useState('');
  const n = Number.parseInt(amount, 10);
  const go = (key) => {
    if (!(n > 0)) return;
    onChange({ [key]: n });
    setAmount('');
  };
  return (
    <div className="hp-box">
      <p className="hp-line"><strong>HP</strong> <span aria-label="Current hit points">{hp.current}</span> / <span {...mathProps('Maximum hit points', math)}>{hp.max}</span>{hp.status && <span className="warn-text"> {hp.status}</span>}</p>
      {/* The same health bar as the character sheet. */}
      {(() => {
        const pct = hp.max > 0 ? Math.max(0, Math.min(100, Math.round((hp.current / hp.max) * 100))) : 0;
        return (
          <div className="hp-bar" role="meter" aria-valuemin={0} aria-valuemax={hp.max} aria-valuenow={hp.current} aria-label="Hit points">
            <div className={`hp-fill ${pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''}`} style={{ width: `${pct}%` }} />
          </div>
        );
      })()}
      {canEdit && (
        <div className="hp-controls">
          <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount of damage or healing" placeholder="Amount" />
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
      {c.skillRanks.available !== null && <p className="small muted">{spent} of <span {...mathProps('Skill ranks available', c.math?.skillRanks)}>{c.skillRanks.available}</span> ranks spent · no more than {c.hd} in one skill</p>}
      {c.kind === 'familiar' && <p className="small muted">A familiar uses its master’s ranks when they’re better than its own.</p>}
      <table className="table compact">
        <thead><tr><th>Skill</th><th>Total</th><th>Ranks</th></tr></thead>
        <tbody>
          {listed.map((name) => {
            const k = c.skills.find((x) => x.name === name);
            return (
              <tr key={name}>
                <td>{name}{k?.classSkill && <span className="muted small"> · class</span>}</td>
                {/* Total before ranks, the same order as the character's own skills. */}
                <td {...(k && !editing ? mathProps(name, k.math, true) : {})}>{k ? signed(k.total) : '—'}</td>
                <td>
                  {editing ? (
                    <input type="number" min="0" max={c.hd} value={ranks[name] ?? ''} aria-label={`${name} ranks`}
                      onChange={(e) => setRanks({ ...ranks, [name]: e.target.value === '' ? '' : Math.max(0, Math.min(c.hd, Number.parseInt(e.target.value, 10) || 0)) })} />
                  ) : k?.ranks || '—'}
                </td>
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
      {c.featSlots !== null && <p className="small muted">{own.length} of {c.featSlots} picked</p>}
      {c.feats.length > 0 && <ul className="feat-list">
        {fromBase.map((f) => <li key={`base-${f}`}>{f} <span className="muted small">· its own</span></li>)}
        {own.map((f, i) => (
          <li key={`${f}-${i}`}>
            {f}
            {canEdit && <> <button type="button" className="link-button small" aria-label={`Remove ${f}`} onClick={() => onSave(own.filter((_, j) => j !== i))}>Remove</button></>}
          </li>
        ))}
      </ul>}
      {!c.feats.length && <p className="muted">No feats yet.</p>}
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
              <span>{t}{t === 'Attack (any creature)' && <span className="muted small"> (counts as 2)</span>}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Resistances, immunities, damage reduction and spell resistance. */
function Defenses({ d, cm = {} }) {
  const parts = [['Resist', d.resist], ['Immune', d.immune], ['DR', d.dr], ['SR', d.sr]].filter(([, v]) => v);
  if (!parts.length) return null;
  const shown = {
    Resist: (v) => <Listed text={v} math={cm.resist} keyOf={(p) => p.split(' ')[0]} title={(k) => `${k[0].toUpperCase()}${k.slice(1)} resistance`} />,
    DR: (v) => <Listed text={v} math={cm.dr} keyOf={(p) => p.split('/')[1]} title={(k) => `Damage reduction (${k === '—' ? 'nothing gets past it' : k})`} />,
    SR: (v) => <span {...mathProps('Spell resistance', cm.sr)}>{v}</span>,
  };
  return <p className="small">{parts.map(([label, v], i) => <span key={label}>{i > 0 && ' · '}<strong>{label}</strong> {shown[label] ? shown[label](v) : v}</span>)}</p>;
}

/** Conditions on the companion, with what they add up to. Shaken twice becomes frightened, fatigued twice exhausted. */
function CompanionConditions({ c, canEdit, onSave }) {
  const [pick, setPick] = useState('');
  const title = (n) => n[0].toUpperCase() + n.slice(1);
  if (!c.conditions.length && !canEdit) return null;
  const add = () => {
    const { add: name, remove = [] } = addingCondition(c.conditions, pick);
    if (!name || c.conditions.includes(name)) return;
    onSave([...c.conditions.filter((n) => !remove.includes(n)), name]);
    setPick('');
  };
  return (
    <div className="sheet-conditions" aria-label="Conditions">
      <p className="conditions">
        Conditions:{' '}
        {c.conditions.length ? c.conditions.map((n) => (
          <span className="chip" key={n} title={CONDITIONS[n]?.note}>
            {title(n)}
            {canEdit && <button type="button" className="chip-x" aria-label={`Remove ${n}`} onClick={() => onSave(c.conditions.filter((x) => x !== n))}>×</button>}
          </span>
        )) : <span className="muted">none</span>}
        {c.conditionNotes && <span className="muted small"> ({c.conditionNotes})</span>}
      </p>
      {canEdit && (
        <div className="inline-form">
          <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Condition to add">
            <option value="">Add a condition…</option>
            {CONDITION_NAMES.map((n) => <option key={n} value={n}>{title(n)}</option>)}
          </select>
          <button type="button" className="button small ghost" onClick={add} disabled={!pick}>Add condition</button>
        </div>
      )}
    </div>
  );
}

/** What an evolution's pick can be. */
function evolutionChoices(ev, c) {
  switch (ev?.choose) {
    case 'ability': return Object.keys(ABILITY_NAMES);
    case 'energy': return ENERGIES;
    case 'energy4': return ENERGIES.filter((e) => e !== 'sonic');
    case 'skill': return SKILLS;
    case 'limbs': return ['arms', 'legs'];
    case 'alignment': return ALIGNMENT_WORDS;
    case 'biteOrSting': return ['bite', 'sting'];
    case 'attack': return [...new Set(c.attacks.map((a) => a.name.replace(/^\d+ /, '').replace(/s$/, '')))];
    default: return null;
  }
}

/** An eidolon's evolutions: what its subtype gives, what's bought from the pool, and a menu to buy more. */
function Evolutions({ c, canEdit, onSave }) {
  const [key, setKey] = useState('');
  const [choice, setChoice] = useState('');
  const picked = c.build.evolutions || [];
  const rules = (k) => evolutionRules(EVOLUTION_BY_KEY[k], c.unchained);
  const ev = key ? rules(key) : null;
  const choices = evolutionChoices(ev, c);
  const add = () => {
    if (!ev || (choices && !choice)) return;
    onSave({ evolutions: [...picked, { key, ...(choice && { choice }) }] });
    setKey('');
    setChoice('');
  };
  const usable = EVOLUTIONS.filter((e) => !(c.unchained && e.apgOnly));
  const label = (e) => {
    const r = rules(e.key);
    return `${r.name}${r.min ? ` (${r.min}th level)` : ''}${r.up ? ` (on ${EVOLUTION_BY_KEY[r.up].name.toLowerCase()})` : ''}`;
  };
  return (
    <section>
      <h2>Evolutions</h2>
      <p className="small muted">{c.pool.spent} of {c.pool.size} evolution points spent</p>
      <ul className="feat-list">
        {picked.map((e, i) => (
          <li key={`${e.key}-${i}`}>
            {EVOLUTION_BY_KEY[e.key]?.name}{e.choice && ` (${ABILITY_NAMES[e.choice] || e.choice})`} <span className="muted small">· {rules(e.key).cost} pt</span>
            {canEdit && <> <button type="button" className="link-button small" aria-label={`Remove ${EVOLUTION_BY_KEY[e.key]?.name}`} onClick={() => onSave({ evolutions: picked.filter((_, j) => j !== i) })}>Remove</button></>}
          </li>
        ))}
        {!picked.length && <li className="muted">None bought yet.</li>}
      </ul>
      {canEdit && (
        <div className="inline-form">
          <select value={key} onChange={(e) => { setKey(e.target.value); setChoice(''); }} aria-label="Evolution to add">
            <option value="">Add an evolution…</option>
            {[1, 2, 3, 4, 6].map((cost) => (
              <optgroup key={cost} label={`${cost}-point evolutions`}>
                {usable.filter((e) => rules(e.key).cost === cost).map((e) => <option key={e.key} value={e.key}>{label(e)}</option>)}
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

/** Armor or barding the companion wears. */
function ArmorForm({ c, onSaveBuild }) {
  const a = c.build.armor || {};
  const [form, setForm] = useState({ name: a.name || '', bonus: a.bonus ?? '', maxDex: a.maxDex ?? '', check: a.check ?? '' });
  const num = (v) => (v === '' || v == null ? null : Number.parseInt(v, 10));
  const save = (e) => {
    e.preventDefault();
    onSaveBuild({ armor: form.name.trim() ? { name: form.name.trim(), bonus: num(form.bonus) ?? 0, maxDex: num(form.maxDex), check: num(form.check) ?? 0 } : null });
  };
  return (
    <form className="inline-form" onSubmit={save} aria-label="Armor or barding">
      <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Armor or barding, like chain shirt barding" aria-label="Armor name" maxLength={40} />
      <label className="inline-label">Armor <input type="number" min="0" max="30" value={form.bonus} onChange={(e) => setForm({ ...form, bonus: e.target.value })} aria-label="Armor bonus" /></label>
      <label className="inline-label">Max Dex <input type="number" min="0" max="20" value={form.maxDex} onChange={(e) => setForm({ ...form, maxDex: e.target.value })} aria-label="Max Dex" /></label>
      <label className="inline-label">Check <input type="number" min="-20" max="0" value={form.check} onChange={(e) => setForm({ ...form, check: e.target.value })} aria-label="Armor check penalty" /></label>
      <button type="submit" className="button small ghost">Save armor</button>
    </form>
  );
}

// Subtypes whose grants need a pick from the summoner.
const PICKS = { archon: 'ability', azata: 'ability', demon: 'ability', psychopomp: 'ability', protean: 'grab', elemental: 'element' };

/** Name, kind of creature, subtype, extra levels, armor and deleting. */
function Setup({ c, onSave, onSaveBuild, onDelete }) {
  const picks = c.build.subtypePicks || {};
  const pickKind = PICKS[c.build.subtype];
  const setPick = (k, v) => onSaveBuild({ subtypePicks: { ...picks, [k]: v || undefined } });
  return (
    <section className="companion-setup">
      <h2>Setup</h2>
      <label className="inline-label">Name <input defaultValue={c.name} maxLength={60} onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && onSave({ name: e.target.value })} /></label>
      <label className="inline-label">{c.kind === 'eidolon' ? 'Base form' : 'Creature'}{' '}
        <select value={c.base.key} onChange={(e) => onSave({ base: e.target.value })}>
          {companionBases(c.kind, c.unchained).map((b) => <option key={b.key} value={b.key}>{b.name}{b.book && b.book !== 'Core Rulebook' ? ` (${b.book})` : ''}</option>)}
        </select>
      </label>
      <label className="inline-label">Extra levels <input type="number" min="-20" max="20" defaultValue={c.levelBonus}
        onBlur={(e) => Number(e.target.value) !== c.levelBonus && onSave({ levelBonus: Number(e.target.value) || 0 })} />
      </label>
      <p className="small muted">For feats like Boon Companion, or anything else that changes its level.</p>
      {c.kind === 'eidolon' && c.unchained && (
        <>
          <label className="inline-label">Subtype{' '}
            <select value={c.build.subtype || ''} onChange={(e) => onSaveBuild({ subtype: e.target.value, subtypePicks: {} })}>
              <option value="">Pick one…</option>
              {Object.entries(EIDOLON_SUBTYPES).map(([k, st]) => <option key={k} value={k}>{st.name} ({st.alignment.join('/')}; {st.forms.join(', ')})</option>)}
            </select>
          </label>
          <label className="inline-label">
            <input type="checkbox" checked={c.build.small === true} onChange={(e) => onSaveBuild({ small: e.target.checked })} />{' '}
            Small (+2 Dex, −4 Str, −2 Con, smaller attacks)
          </label>
          {pickKind === 'ability' && (
            <label className="inline-label">Its ability increase{' '}
              <select value={picks.ability || ''} onChange={(e) => setPick('ability', e.target.value)}>
                <option value="">Pick one…</option>
                {Object.entries(ABILITY_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
          )}
          {pickKind === 'grab' && (
            <label className="inline-label">Its grab uses{' '}
              <select value={picks.grab || ''} onChange={(e) => setPick('grab', e.target.value)}>
                <option value="">Pick one…</option>
                {evolutionChoices({ choose: 'attack' }, c).map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          )}
          {pickKind === 'element' && (
            <label className="inline-label">Element{' '}
              <select value={picks.element || ''} onChange={(e) => setPick('element', e.target.value)}>
                <option value="">Pick one…</option>
                {ELEMENTS.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          )}
        </>
      )}
      {c.kind === 'eidolon' && (
        <label className="inline-label">Extra class skills (4)
          <select multiple value={c.build.classSkills || []} aria-label="Extra class skills"
            onChange={(e) => onSaveBuild({ classSkills: [...e.target.selectedOptions].map((o) => o.value).slice(0, 4) })}>
            {SKILLS.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      )}
      <ArmorForm c={c} onSaveBuild={onSaveBuild} />
      <button type="button" className="button ghost small" onClick={onDelete}>Delete {c.name}</button>
    </section>
  );
}

/** The hunter's animal focus on her companion: one aspect (two from 8th level) that stays until she changes it. */
function AnimalFocus({ c, canEdit, onSave }) {
  const picked = c.focus.picked;
  const set = (i, key) => {
    const next = [...picked];
    next[i] = key;
    onSave(next.filter(Boolean));
  };
  return (
    <div className="small companion-focus">
      <strong>Animal focus</strong>{' '}
      {Array.from({ length: c.focus.most }, (_, i) => (canEdit ? (
        <select key={i} aria-label={`Aspect ${i + 1}`} value={picked[i] || ''} onChange={(e) => set(i, e.target.value)}>
          <option value="">None</option>
          {Object.entries(ASPECT_NAMES).filter(([k]) => k === picked[i] || !picked.includes(k)).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select>
      ) : <span key={i}>{ASPECT_NAMES[picked[i]] || '—'} </span>))}
      <span className="muted"> stays on until the hunter changes it</span>
    </div>
  );
}
