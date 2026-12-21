import { useState } from 'react';
import { KNOWLEDGES, SKILLS } from '../../../shared/pf1e/character.js';
import { GEAR_GROUPS, WEAPON_GROUP_NAMES } from '../../../shared/pf1e/equipment.js';
import { SPELL_SCHOOLS } from '../../../shared/pf1e/feats.js';
import { raceWithOptions } from '../../../shared/pf1e/racialTraits.js';
import { classFeatures } from '../../../shared/pf1e/classFeatures.js';
import { signed } from './format.js';

const KINDED = ['Craft', 'Perform', 'Profession'];

/** Every skill name a player can pick, plus any kinds of Craft, Perform or Profession the build already has. */
export function skillOptions(build) {
  const plain = SKILLS.map((s) => s.name).filter((n) => n !== 'Knowledge' && !KINDED.includes(n));
  const knowledge = KNOWLEDGES.map((k) => `Knowledge (${k})`);
  const kinds = Object.keys(build.skills).filter((n) => KINDED.some((k) => n.startsWith(`${k} (`)));
  return [...new Set([...plain, ...knowledge, ...kinds])].sort();
}

/** A skill like "Craft (alchemy)": pick the skill, then type what kind. */
export function KindSkillInput({ kinds = KINDED, value, onChange, label }) {
  const m = /^(\w+) \((.*)\)$/.exec(value || '');
  const [base, setBase] = useState(m?.[1] || kinds[0]);
  const [kind, setKind] = useState(m?.[2] || '');
  const send = (b, k) => onChange(k.trim() ? `${b} (${k.trim().toLowerCase()})` : '');
  return (
    <div className="add-row">
      <label className="inline-label">
        {label}
        <select value={base} onChange={(e) => { setBase(e.target.value); send(e.target.value, kind); }}>
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label className="inline-label">
        for
        <input value={kind} maxLength={30} placeholder="e.g. alchemy" onChange={(e) => { setKind(e.target.value); send(base, e.target.value); }} />
      </label>
    </div>
  );
}

/** Race picks: the gnome's Obsessive skill, the samsaran's two skills, or the half-elf's bonus Skill Focus. */
export function RaceChoices({ race, build, update }) {
  const choices = build.choices;
  const set = (changes) => update({ choices: { ...choices, ...changes } });
  const pick = race.skillChoices;
  return (
    <>
      {pick && (
        <fieldset>
          <legend>{pick.label}</legend>
          <p className="muted small">
            +{pick.bonus} on {pick.count === 1 ? 'a skill' : `${pick.count} skills`} of your choice
            {pick.classSkill ? ', and they’re always class skills' : ''}.
          </p>
          {Array.from({ length: pick.count }, (_, i) => {
            const setOne = (name) => {
              const next = [...choices.raceSkills];
              next[i] = name;
              set({ raceSkills: next.filter(Boolean) });
            };
            return pick.kinds ? (
              <KindSkillInput key={i} kinds={pick.kinds} value={choices.raceSkills[i]} onChange={setOne} label="Skill" />
            ) : (
              <label key={i} className="inline-label">
                Skill {i + 1}
                <select value={choices.raceSkills[i] || ''} onChange={(e) => setOne(e.target.value)}>
                  <option value="">Choose…</option>
                  {skillOptions(build).map((n) => (
                    <option key={n} value={n} disabled={choices.raceSkills.includes(n) && choices.raceSkills[i] !== n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </fieldset>
      )}
      {race.skillFocusChoice && (
        <label>
          Bonus Skill Focus (Adaptability)
          <select value={choices.raceSkillFocus} onChange={(e) => set({ raceSkillFocus: e.target.value })}>
            <option value="">Choose a skill</option>
            {skillOptions(build).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

/** Favored class: +1 HP or +1 skill rank each level in it. Half-elves get two. */
export function FavoredClasses({ race, build, update, classesById }) {
  const slots = race?.favoredClasses || 1;
  const favored = build.choices.favored;
  const set = (i, changes) => {
    const next = [...favored];
    next[i] = { bonus: 'hp', ...next[i], ...changes };
    update({ choices: { ...build.choices, favored: next.filter((f) => f?.classId) } });
  };
  if (!build.classes.length) return null;
  return (
    <fieldset>
      <legend>Favored class{slots > 1 ? 'es' : ''}</legend>
      <p className="muted small">Each level in a favored class gives +1 HP or +1 skill rank.</p>
      {Array.from({ length: slots }, (_, i) => (
        <div key={i} className="add-row">
          <label className="inline-label">
            Class
            <select value={favored[i]?.classId || ''} onChange={(e) => set(i, { classId: e.target.value })}>
              <option value="">None</option>
              {build.classes.map((c) => (
                <option key={c.id} value={c.id} disabled={favored.some((f, n) => n !== i && f.classId === c.id)}>
                  {classesById[c.id]?.name}
                </option>
              ))}
            </select>
          </label>
          {favored[i]?.classId && (
            <label className="inline-label">
              Bonus
              <select value={favored[i].bonus} onChange={(e) => set(i, { bonus: e.target.value })}>
                <option value="hp">+1 HP a level</option>
                <option value="skill">+1 skill rank a level</option>
              </select>
            </label>
          )}
        </div>
      ))}
    </fieldset>
  );
}

/** Fighter weapon training: pick a weapon group each time it's gained. Earlier groups get the bigger bonus. */
export function WeaponTraining({ build, update }) {
  const count = build.classes.reduce((n, c) => n + (classFeatures(c.id, c.levels)?.weaponTraining || 0), 0);
  if (!count) return null;
  const groups = build.choices.weaponTraining;
  const setGroup = (i, g) => {
    const next = [...groups];
    next[i] = g;
    update({ choices: { ...build.choices, weaponTraining: next.filter(Boolean) } });
  };
  return (
    <fieldset>
      <legend>Weapon training</legend>
      {Array.from({ length: count }, (_, i) => (
        <label key={i} className="inline-label">
          Group {i + 1} (+{count - i})
          <select value={groups[i] || ''} onChange={(e) => setGroup(i, e.target.value)}>
            <option value="">Choose…</option>
            {Object.entries(WEAPON_GROUP_NAMES).map(([key, name]) => (
              <option key={key} value={key} disabled={groups.includes(key) && groups[i] !== key}>
                {name}
              </option>
            ))}
          </select>
        </label>
      ))}
    </fieldset>
  );
}

/** The choice a feat needs: a skill, a weapon or a school of magic. */
export function FeatChoiceInput({ kind, build, value, onChange, label }) {
  const option = (n) => (
    <option key={n} value={n}>
      {n}
    </option>
  );
  if (kind === 'weapon') {
    // Your own weapons first, then every weapon by proficiency, plus unarmed strikes, rays and grapples.
    const mine = [...new Set(build.items.filter((i) => i.category === 'weapon').map((i) => i.name))];
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        <option value="">Choose a weapon…</option>
        {mine.length > 0 && <optgroup label="Your weapons">{mine.map(option)}</optgroup>}
        <optgroup label="Other attacks">{['Ray', 'Grapple', 'Bite', 'Claw', 'Gore', 'Slam'].map(option)}</optgroup>
        {GEAR_GROUPS.weapon.map(([group, list]) => (
          <optgroup key={group} label={group}>
            {list.map((w) => option(w.name))}
          </optgroup>
        ))}
      </select>
    );
  }
  const list = kind === 'skill' ? skillOptions(build) : SPELL_SCHOOLS;
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="">Choose a {kind}…</option>
      {list.map(option)}
    </select>
  );
}

/** Heritage and alternate racial traits: swaps for some of the race's normal traits. */
export function RaceOptions({ race, build, update }) {
  const [open, setOpen] = useState(false);
  const choices = build.choices;
  const picked = choices.altTraits || [];
  const alternates = race.alternates || [];
  const heritages = race.heritages || [];
  if (!alternates.length && !heritages.length) return null;

  // Changing traits can take away picks the old traits gave, like Obsessive's skill or a second favored class.
  const set = (changes) => {
    const next = { ...choices, ...changes };
    const shaped = raceWithOptions(race, race.id, next);
    if (!shaped.skillChoices) next.raceSkills = [];
    if (!shaped.skillFocusChoice) next.raceSkillFocus = '';
    if (!shaped.secondBonus) next.racialBonus2 = '';
    next.favored = next.favored.slice(0, shaped.favoredClasses || 1);
    update({ choices: next });
  };
  // What the traits already picked replace, so traits that clash can't both be taken.
  const replacedBy = {};
  for (const a of alternates.filter((x) => picked.includes(x.slug))) for (const r of a.replaces) replacedBy[r] = a.name;
  const picks = choices.altTraitPicks || {};
  const toggle = (slug, on) => set({
    altTraits: on ? [...picked, slug] : picked.filter((s) => s !== slug),
    altTraitPicks: on ? picks : Object.fromEntries(Object.entries(picks).filter(([k]) => k !== slug)),
  });
  const setPick = (alt, i, value) => {
    const list = [...(picks[alt.slug] || [])];
    list[i] = value;
    set({ altTraitPicks: { ...picks, [alt.slug]: list.filter(Boolean) } });
  };

  return (
    <fieldset className="race-options">
      <legend>Heritage and alternate racial traits</legend>
      {heritages.length > 0 && (
        <label>
          Heritage
          <select value={choices.heritage || ''} onChange={(e) => set({ heritage: e.target.value })}>
            <option value="">Standard {race.name.toLowerCase()}</option>
            {heritages.map((h) => (
              <option key={h.key} value={h.key}>
                {h.name} ({h.ancestry}): {Object.entries(h.abilities).map(([ab, n]) => `${ab.toUpperCase()} ${signed(n)}`).join(', ')}
              </option>
            ))}
          </select>
        </label>
      )}
      {heritages.filter((h) => h.key === choices.heritage).map((h) => (
        <p key={h.key} className="muted small">
          +2 on {[...h.skills, h.note ? 'Perform' : null].filter(Boolean).join(' and ')} instead of the usual skill bonuses, and {h.spellLike} once a day instead of the usual spell-like ability.
        </p>
      ))}
      {alternates.length > 0 && (
        <>
          <p className="muted small">
            {picked.length ? `${picked.length} taken. ` : ''}Each one replaces some of the {race.name.toLowerCase()}’s normal traits. Check with your GM first.{' '}
            <button type="button" className="link-button" onClick={() => setOpen(!open)} aria-expanded={open}>
              {open ? 'Hide' : `Show all ${alternates.length}`}
            </button>
          </p>
          <ul className="alt-traits">
            {alternates.filter((a) => open || picked.includes(a.slug)).map((a) => {
              const on = picked.includes(a.slug);
              const clash = !on && a.replaces.map((r) => replacedBy[r]).find(Boolean);
              return (
                <li key={a.slug} className={on ? 'chosen' : ''}>
                  <label className="checkbox">
                    <input type="checkbox" checked={on} disabled={Boolean(clash)} onChange={(e) => toggle(a.slug, e.target.checked)} />{' '}
                    <span className="choice-name">{a.name}</span>
                    {a.replaces.length > 0 && <small className="muted"> · replaces {a.replaces.join(', ')}</small>}
                    {clash && <small className="muted"> · clashes with {clash}</small>}
                  </label>
                  <p className="small">{a.summary}</p>
                  {on && a.choose && (
                    <p className="edit-row trait-picks">
                      {Array.from({ length: a.choose.count || 1 }, (_, i) => (
                        <select key={i} value={picks[a.slug]?.[i] || ''} onChange={(e) => setPick(a, i, e.target.value)}
                          aria-label={`${a.name} ${a.choose.kind === 'skills' ? 'skill' : 'energy type'} ${i + 1}`}>
                          <option value="">{a.choose.kind === 'skills' ? 'Pick a skill…' : 'Pick an energy type…'}</option>
                          {a.choose.from.filter((o) => o === picks[a.slug]?.[i] || !(picks[a.slug] || []).includes(o)).map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      ))}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </fieldset>
  );
}
