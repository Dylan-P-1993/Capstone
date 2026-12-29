import { useMemo, useState } from 'react';
import { api } from '../api.js';
import { CRS, SIZES, TYPES, buildCreature, cleanCreature, suggestCreature } from '../../../shared/pf1e/monsterCreation.js';

const ABILITIES = [['str', 'Str'], ['dex', 'Dex'], ['con', 'Con'], ['int', 'Int'], ['wis', 'Wis'], ['cha', 'Cha']];
const SAVES = [['fortitude', 'Fort'], ['reflex', 'Ref'], ['will', 'Will']];
const ALIGNMENTS = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'];
const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** The form's copy of a creature, with numbers as text so half-typed values don't jump around. */
function toForm(c) {
  const s = c || { ...suggestCreature({ cr: '1', type: 'animal', size: 'Medium' }), name: '' };
  return {
    ...s,
    name: s.name ?? '', hd: String(s.hd), naturalArmor: String(s.naturalArmor ?? 0), armor: String(s.armor ?? 0), deflection: String(s.deflection ?? 0),
    abilities: Object.fromEntries(ABILITIES.map(([k]) => [k, s.abilities?.[k] == null ? '' : String(s.abilities[k])])),
    attacks: (s.attacks || []).map((a) => ({ ...a, count: String(a.count ?? 1), bonus: String(a.bonus ?? 0) })),
    alignment: s.alignment || 'N', subtypes: s.subtypes || '', speed: s.speed || '30 ft.', senses: s.senses || '', ranged: s.ranged || '',
    feats: s.feats || '', skills: s.skills || '', languages: s.languages || '', qualities: s.qualities || '', defenses: s.defenses || '',
    specialAttacks: s.specialAttacks || '', abilitiesText: s.abilitiesText || '', description: s.description || '',
  };
}

/** The creature to check and save, from the form. */
const fromForm = (f) => ({
  ...f,
  hd: Number(f.hd),
  naturalArmor: Number(f.naturalArmor || 0), armor: Number(f.armor || 0), deflection: Number(f.deflection || 0),
  abilities: Object.fromEntries(ABILITIES.map(([k]) => [k, f.abilities[k] === '' ? null : Number(f.abilities[k])])),
  attacks: f.attacks.map((a) => ({ ...a, count: Number(a.count || 1), bonus: Number(a.bonus || 0) })),
});

/**
 * Makes or changes a homebrew creature with the Bestiary's monster creation rules: pick a CR, type and size, start
 * from the tables, then adjust while it shows how close each number is to the CR's targets.
 */
export default function CreatureBuilder({ editing, onSaved, onCancel }) {
  const [f, setF] = useState(() => toForm(editing?.creature));
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (changes) => setF((x) => ({ ...x, ...changes }));
  const field = (key) => ({ value: f[key], onChange: (e) => set({ [key]: e.target.value }) });
  const setAbility = (k, v) => set({ abilities: { ...f.abilities, [k]: v } });
  const setAttack = (i, changes) => set({ attacks: f.attacks.map((a, n) => (n === i ? { ...a, ...changes } : a)) });
  const checked = useMemo(() => cleanCreature(fromForm(f)), [f]);
  // The numbers show from the start, before it has a name.
  const preview = useMemo(() => (f.name.trim() ? checked : cleanCreature(fromForm({ ...f, name: 'Unnamed' }))), [f, checked]);
  const built = useMemo(() => (preview.creature ? buildCreature(preview.creature) : null), [preview]);
  const type = TYPES[f.type];

  // Starts again from the Bestiary's tables for the CR, type and size picked, keeping the name and words.
  const fromTables = () => {
    const s = suggestCreature({ cr: f.cr, type: f.type, size: f.size, role: f.role });
    setF((x) => ({ ...toForm({ ...x, ...s, attacks: x.attacks.length ? x.attacks.map((a) => ({ ...a, count: Number(a.count), bonus: Number(a.bonus) })) : s.attacks }), name: x.name }));
  };
  // Natural armor that brings AC to the CR's target.
  const fitAc = () => {
    if (!built?.target) return;
    set({ naturalArmor: String(Math.max(0, Number(f.naturalArmor || 0) + built.target.ac - built.ac)) });
  };

  const save = async (e) => {
    e.preventDefault();
    if (checked.problem) { setProblem(checked.problem); return; }
    setProblem(null);
    setBusy(true);
    try {
      const { creature } = editing
        ? await api(`/homebrew/creatures/${editing.key}`, { method: 'PUT', body: { creature: checked.creature } })
        : await api('/homebrew/creatures', { method: 'POST', body: { creature: checked.creature } });
      onSaved(creature);
    } catch (err) {
      setProblem(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="item-form creature-builder" onSubmit={save} aria-labelledby="builder-heading">
      <h2 id="builder-heading">{editing ? `Change ${editing.name}` : 'Make a creature'}</h2>
      <p className="muted small">
        Built with the Bestiary’s monster creation rules: pick its CR, type and size, start from the tables, then change anything.
        The numbers under the form show how close it comes to its CR.
      </p>
      <div className="item-form-row">
        <label className="grow">Name<input {...field('name')} maxLength={100} placeholder="Like Cinder Hound" required /></label>
        <label className="short">CR<select {...field('cr')}>{CRS.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <div className="item-form-row">
        <label>Type<select {...field('type')}>{Object.keys(TYPES).map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Size<select {...field('size')}>{Object.keys(SIZES).map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Fights with
          <select {...field('role')}>
            <option value="combat">Attacks (high attack)</option>
            <option value="caster">Spells and abilities (low attack)</option>
          </select>
        </label>
        <button type="button" className="button small ghost" onClick={fromTables}>Start from the tables</button>
      </div>
      <div className="item-form-row">
        <label className="short">Alignment<select {...field('alignment')}>{ALIGNMENTS.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label>Subtypes<input {...field('subtypes')} maxLength={60} placeholder="Like fire" /></label>
        <label className="short">Hit Dice<input type="number" min="1" max="40" {...field('hd')} /></label>
      </div>

      <fieldset>
        <legend>Ability scores</legend>
        <div className="item-form-row">
          {ABILITIES.map(([k, label]) => (
            <label key={k} className="short">{label}
              <input type="number" min="0" max="60" value={f.abilities[k]} placeholder={k === 'con' || k === 'int' ? '—' : ''}
                onChange={(e) => setAbility(k, e.target.value)} />
            </label>
          ))}
        </div>
        <p className="muted small">
          A {f.size.toLowerCase()} creature’s usual Str {SIZES[f.size].str}, Dex {SIZES[f.size].dex}, Con {SIZES[f.size].con}.
          {type?.noCon && ` ${f.type === 'undead' ? 'Undead' : 'Constructs'} have no Con: leave it blank.`} No Int means a mindless creature, with no skills or feats.
        </p>
      </fieldset>

      <fieldset>
        <legend>Defense</legend>
        <div className="item-form-row">
          <label className="short">Natural armor<input type="number" min="0" max="40" {...field('naturalArmor')} /></label>
          <label className="short">Armor<input type="number" min="0" max="20" {...field('armor')} /></label>
          <label className="short">Deflection<input type="number" min="0" max="10" {...field('deflection')} /></label>
          <button type="button" className="link-button" onClick={fitAc}>Natural armor to fit the CR</button>
        </div>
        <div className="item-form-row" role="group" aria-label="Good saves">
          <span className="small muted">Good saves:</span>
          {SAVES.map(([k, label]) => (
            <label key={k} className="check">
              <input type="checkbox" checked={f.goodSaves.includes(k)}
                onChange={(e) => set({ goodSaves: e.target.checked ? [...f.goodSaves, k] : f.goodSaves.filter((s) => s !== k) })} /> {label}
            </label>
          ))}
        </div>
        <div className="item-form-row">
          <label>Defensive abilities<input {...field('defenses')} maxLength={200} placeholder="Like DR 5/magic, fire resistance 10" /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Attacks</legend>
        {f.attacks.map((a, i) => (
          <div className="item-form-row" key={i}>
            <label>Attack<input value={a.name} maxLength={40} onChange={(e) => setAttack(i, { name: e.target.value })} /></label>
            <label className="short">How many<input type="number" min="1" max="10" value={a.count} onChange={(e) => setAttack(i, { count: e.target.value })} /></label>
            <label className="short">Damage<input value={a.dice} onChange={(e) => setAttack(i, { dice: e.target.value })} placeholder="1d8" /></label>
            <label className="short">With
              <select value={a.ability} onChange={(e) => setAttack(i, { ability: e.target.value })}><option value="str">Str</option><option value="dex">Dex</option></select>
            </label>
            <label className="short">Extra bonus<input type="number" min="-10" max="20" value={a.bonus} onChange={(e) => setAttack(i, { bonus: e.target.value })} /></label>
            <label className="check"><input type="checkbox" checked={a.natural} onChange={(e) => setAttack(i, { natural: e.target.checked })} /> Natural</label>
            {a.natural && <label className="check"><input type="checkbox" checked={a.secondary} onChange={(e) => setAttack(i, { secondary: e.target.checked })} /> Secondary</label>}
            <button type="button" className="chip-x" aria-label={`Remove ${a.name || 'this attack'}`} onClick={() => set({ attacks: f.attacks.filter((_, n) => n !== i) })}>×</button>
          </div>
        ))}
        {f.attacks.length < 8 && (
          <button type="button" className="link-button" onClick={() => set({ attacks: [...f.attacks, { name: 'Claw', count: '2', dice: '1d6', ability: 'str', bonus: '0', natural: true, secondary: false }] })}>
            Add an attack
          </button>
        )}
        <div className="item-form-row">
          <label>Speed<input {...field('speed')} maxLength={80} /></label>
          <label>Ranged<input {...field('ranged')} maxLength={160} placeholder="Like longbow +5 (1d8/×3)" /></label>
        </div>
        <div className="item-form-row">
          <label className="grow">Special attacks<input {...field('specialAttacks')} maxLength={200} placeholder="Like breath weapon (30-ft. cone, 4d6 fire, DC 15)" /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Skills, feats and the rest</legend>
        <div className="item-form-row">
          <label>Senses<input {...field('senses')} maxLength={120} placeholder="Like darkvision 60 ft.; Perception +8" /></label>
          <label>Languages<input {...field('languages')} maxLength={160} /></label>
        </div>
        <label>Feats{built && <span className="muted small"> ({built.feats} for its Hit Dice)</span>}<input {...field('feats')} maxLength={400} /></label>
        <label>Skills{built && <span className="muted small"> ({built.ranks} ranks for its Hit Dice)</span>}<input {...field('skills')} maxLength={400} /></label>
        <label>Special qualities<input {...field('qualities')} maxLength={200} /></label>
        <label>Special abilities<textarea {...field('abilitiesText')} rows={3} maxLength={4000} placeholder="Each ability's rules. The Bestiary's rule of thumb for a DC is 10 + half its Hit Dice + an ability modifier." /></label>
        <label>Description<textarea {...field('description')} rows={2} maxLength={2000} /></label>
      </fieldset>

      {built && <CreatureCheck built={built} cr={f.cr} />}
      {problem && <p className="error-note" role="alert">{problem}</p>}
      <div className="item-form-row">
        <button type="submit" className="button small" disabled={busy}>{editing ? 'Save changes' : 'Add to my bestiary'}</button>
        {onCancel && <button type="button" className="link-button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

/** The creature's numbers, each beside its CR's target. */
function CreatureCheck({ built, cr }) {
  return (
    <section className="creature-check" aria-label="How it compares with its CR">
      <h3>As built <span className="muted small">(CR {cr}: {built.xp?.toLocaleString()} XP, about {built.treasureGp?.toLocaleString()} gp of treasure)</span></h3>
      <p className="small">
        {built.hp} hp ({built.hpDice}); AC {built.ac}, touch {built.touch}, flat-footed {built.flat}; Fort {signed(built.saves.fortitude)},
        Ref {signed(built.saves.reflex)}, Will {signed(built.saves.will)}; Init {signed(built.init)}; BAB {signed(built.bab)}, CMB {signed(built.cmb)}, CMD {built.cmd}
        {built.attacks.length > 0 && <>; {built.attacks.map((a) => `${a.count > 1 ? `${a.count} ` : ''}${a.name.toLowerCase()} ${signed(a.toHit)} (${a.dice})`).join(', ')}</>}
      </p>
      {built.sizeNote && <p className="small muted">{built.sizeNote}</p>}
      <table className="table creature-targets">
        <thead><tr><th>Number</th><th>This creature</th><th>CR {cr} target</th><th /></tr></thead>
        <tbody>
          {built.checks.map((c) => (
            <tr key={c.what} className={`verdict-${c.verdict}`}>
              <td>{c.what}</td>
              <td>{c.value}</td>
              <td>{c.target}</td>
              <td className="small">{c.verdict === 'ok' ? 'On target' : <>{c.verdict === 'low' ? 'Low' : 'High'}: {c.advice}</>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">The Bestiary says these are guides, not rules: most monsters are strong in one area and weaker in another.</p>
    </section>
  );
}
