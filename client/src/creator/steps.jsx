import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { ALIGNMENTS } from '../../../shared/pf1e/build.js';
import { ABILITIES, mod } from '../../../shared/pf1e/character.js';
import { applyRace } from '../../../shared/pf1e/races.js';
import { aOrAn } from '../../../shared/pf1e/words.js';
import { useAskGm } from './askGm.js';
import { raceWithOptions } from '../../../shared/pf1e/racialTraits.js';
import { BUDGETS, POINT_COST, pointsSpent } from '../../../shared/pf1e/pointBuy.js';
import { featChoice, repeatable } from '../../../shared/pf1e/feats.js';
import { FINESSE, GEAR_GROUPS, WEAPONS } from '../../../shared/pf1e/equipment.js';
import MaterialSelect from '../items/MaterialSelect.jsx';
import { MAGIC_GROUPS, MAGIC_ITEMS, magicItem } from '../../../shared/pf1e/magicItems.js';
import { describeBonuses } from '../../../shared/pf1e/magic.js';
import { NPC_ROLES, npcScores } from '../../../shared/pf1e/npc.js';
import { ABILITY_NAMES, rollAbility, signed, stillNeeded } from './format.js';
import { FavoredClasses, FeatChoiceInput, RaceChoices, RaceOptions, WeaponTraining } from './choices.jsx';
import { MythicLevels } from './mythic.jsx';
import ArchetypePicker from './archetypes.jsx';
import ClassChoices from './classChoices.jsx';

const ALIGNMENT_NAMES = {
  LG: 'Lawful good', NG: 'Neutral good', CG: 'Chaotic good',
  LN: 'Lawful neutral', N: 'Neutral', CN: 'Chaotic neutral',
  LE: 'Lawful evil', NE: 'Neutral evil', CE: 'Chaotic evil',
};

// The races come in three groups, from the Core Rulebook and the Advanced Race Guide.
const RACE_GROUPS = [
  ['core', 'Core races', null],
  ['featured', 'Featured races', null],
  ['uncommon', 'Uncommon races', 'Rarer in most games.'],
];

/** Step 1: name, alignment, race and the racial +2. */
export function ConceptStep({ build, update, options }) {
  const askGm = useAskGm();
  const base = options.races.find((r) => r.id === build.raceId);
  // The race after any heritage and alternate racial traits.
  const race = base && raceWithOptions(base, base.id, build.choices);
  return (
    <div className="form">
      <label>
        Name
        <input value={build.name} onChange={(e) => update({ name: e.target.value })} maxLength={80} required placeholder="Like Mira Thornwood" />
      </label>
      <label>
        Alignment
        <select value={build.alignment} onChange={(e) => update({ alignment: e.target.value })}>
          <option value="">Not chosen</option>
          {ALIGNMENTS.map((a) => (
            <option key={a} value={a}>
              {ALIGNMENT_NAMES[a]}
            </option>
          ))}
        </select>
      </label>
      <div className="add-row">
        <label>
          Deity or ideal
          <input value={build.choices.deity?.name || ''} maxLength={60} placeholder="Optional, any name"
            onChange={(e) => update({ choices: { ...build.choices, deity: { ...build.choices.deity, name: e.target.value } } })} />
        </label>
        <label>
          Favored weapon
          <select value={build.choices.deity?.weapon || ''}
            onChange={(e) => update({ choices: { ...build.choices, deity: { ...build.choices.deity, weapon: e.target.value || null } } })}>
            <option value="">None</option>
            {[...WEAPONS].sort((a, b) => a.name.localeCompare(b.name)).map((w) => <option key={w.key}>{w.name}</option>)}
          </select>
        </label>
      </div>

      <fieldset>
        <legend>Race</legend>
        {RACE_GROUPS.map(([group, heading, note]) => (
          <div key={group} className="race-group">
            <h3>{heading}</h3>
            {note && <p className="muted small">{note}{askGm}</p>}
            <div className="choice-grid">
              {options.races
                .filter((r) => r.group === group)
                .map((r) => (
                  <label key={r.id} className={`choice ${build.raceId === r.id ? 'chosen' : ''}`}>
                    <input
                      type="radio"
                      name="race"
                      value={r.id}
                      checked={build.raceId === r.id}
                      onChange={() => update({
                        raceId: r.id,
                        racialBonus: r.chooseBonus ? build.racialBonus : '',
                        choices: {
                          ...build.choices, raceSkills: [], raceSkillFocus: '', favored: build.choices.favored.slice(0, r.favoredClasses || 1),
                          altTraits: [], heritage: '', racialBonus2: '',
                        },
                      })}
                    />
                    <span className="choice-name">{r.name}</span>
                    <small>
                      {r.chooseBonus
                        ? '+2 to one ability of your choice'
                        : Object.entries(r.abilities).map(([ab, n]) => `${ab.toUpperCase()} ${signed(n)}`).join(', ')}
                      {' · '}
                      {r.size}, speed {r.speed} ft.
                    </small>
                  </label>
                ))}
            </div>
          </div>
        ))}
      </fieldset>
      {race && (
        <p className="muted">
          {base.summary} <Link to={`/rules/entry/${base.id}`} target="_blank">Read the full {base.name} entry</Link>
        </p>
      )}
      {base && <RaceOptions race={base} build={build} update={update} />}

      {race?.chooseBonus && (
        <label>
          Racial +2 goes to
          <select value={build.racialBonus} onChange={(e) => update({ racialBonus: e.target.value })}>
            <option value="">Choose an ability</option>
            {ABILITIES.map((ab) => (
              <option key={ab} value={ab}>
                {ABILITY_NAMES[ab]}
              </option>
            ))}
          </select>
        </label>
      )}
      {race?.secondBonus && (
        <label>
          Second +2 (Dual Talent) goes to
          <select value={build.choices.racialBonus2 || ''} onChange={(e) => update({ choices: { ...build.choices, racialBonus2: e.target.value } })}>
            <option value="">Choose an ability</option>
            {ABILITIES.map((ab) => (
              <option key={ab} value={ab} disabled={ab === build.racialBonus}>
                {ABILITY_NAMES[ab]}
              </option>
            ))}
          </select>
        </label>
      )}
      {race && <RaceChoices race={race} build={build} update={update} />}
    </div>
  );
}

/** An NPC's scores from the Core Rulebook's table, by its role, basic (NPC classes) or heroic (PC classes). */
function NpcScores({ onPick }) {
  const [role, setRole] = useState('melee');
  return (
    <div className="edit-row npc-scores">
      <label className="inline-label">NPC scores for a
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          {Object.entries(NPC_ROLES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
        </select>
      </label>
      <button type="button" className="button ghost small" onClick={() => onPick(npcScores(role, false))}>Basic NPC</button>
      <button type="button" className="button ghost small" onClick={() => onPick(npcScores(role, true))}>Heroic NPC</button>
      <span className="muted small">Basic for NPC classes like warrior or expert, heroic for PC classes. Race is added after.</span>
    </div>
  );
}

/** Step 2: ability scores, by point buy or by rolling. */
export function AbilitiesStep({ build, update, options, npc = false }) {
  const base = options.races.find((r) => r.id === build.raceId);
  const race = base && raceWithOptions(base, base.id, build.choices);
  const final = applyRace(race, build.abilities, [build.racialBonus, race?.secondBonus ? build.choices.racialBonus2 : null]);
  const pointBuy = build.abilityMethod === 'pointBuy';
  const spent = pointsSpent(build.abilities);

  const setScore = (ab, value) => update({ abilities: { ...build.abilities, [ab]: value } });
  const switchMethod = (method) => {
    // Point buy starts everyone at 10, which costs nothing.
    if (method === 'pointBuy') update({ abilityMethod: method, abilities: Object.fromEntries(ABILITIES.map((ab) => [ab, 10])) });
    else update({ abilityMethod: method });
  };
  const rollAll = () => update({ abilities: Object.fromEntries(ABILITIES.map((ab) => [ab, rollAbility()])) });
  // The +1s picked at 4th, 8th and later levels.
  const raised = Object.fromEntries(ABILITIES.map((ab) => [ab, boostsOf(build).filter((x) => x === ab).length]));

  return (
    <div className="form">
      <fieldset className="method-toggle">
        <legend>How to choose scores</legend>
        <label>
          <input type="radio" name="method" checked={pointBuy} onChange={() => switchMethod('pointBuy')} /> Point buy
        </label>
        <label>
          <input type="radio" name="method" checked={!pointBuy} onChange={() => switchMethod('rolled')} /> Rolled or entered
        </label>
      </fieldset>

      {npc && <NpcScores onPick={(abilities) => update({ abilityMethod: 'rolled', abilities })} />}
      {pointBuy ? (
        <div className="point-buy-bar">
          <label>
            Budget
            <select value={build.budget} onChange={(e) => update({ budget: Number(e.target.value) })}>
              {BUDGETS.map((b) => (
                <option key={b.points} value={b.points}>
                  {b.points} points ({b.label})
                </option>
              ))}
            </select>
          </label>
          <p className={spent > build.budget ? 'over-budget' : ''} aria-live="polite">
            {spent ?? '—'} of {build.budget} points spent
          </p>
        </div>
      ) : (
        <p>
          <button type="button" className="button ghost small" onClick={rollAll}>
            Roll 4d6 for each score
          </button>{' '}
          <span className="muted small">Keeps the best three dice. You can also type your own scores.</span>
        </p>
      )}

      <table className="table ability-table">
        <thead>
          <tr>
            <th scope="col">Ability</th>
            <th scope="col">Base</th>
            {pointBuy && <th scope="col">Cost</th>}
            <th scope="col">{boostsOf(build).length ? 'With race and increases' : 'With race'}</th>
            <th scope="col">Modifier</th>
          </tr>
        </thead>
        <tbody>
          {ABILITIES.map((ab) => {
            const base = build.abilities[ab];
            return (
              <tr key={ab}>
                <th scope="row">{ABILITY_NAMES[ab]}</th>
                <td>
                  {pointBuy ? (
                    <span className="stepper">
                      <button
                        type="button"
                        onClick={() => setScore(ab, base - 1)}
                        disabled={base <= 7}
                        aria-label={`Lower ${ABILITY_NAMES[ab]}`}
                      >
                        −
                      </button>
                      <output aria-label={ABILITY_NAMES[ab]}>{base}</output>
                      <button
                        type="button"
                        onClick={() => setScore(ab, base + 1)}
                        disabled={base >= 18}
                        aria-label={`Raise ${ABILITY_NAMES[ab]}`}
                      >
                        +
                      </button>
                    </span>
                  ) : (
                    <input
                      type="number"
                      min="1"
                      max="40"
                      value={base}
                      onChange={(e) => setScore(ab, Number.parseInt(e.target.value, 10) || 0)}
                      aria-label={ABILITY_NAMES[ab]}
                      className="score-input"
                    />
                  )}
                </td>
                {pointBuy && <td>{POINT_COST[base] ?? '—'}</td>}
                <td>{final[ab] + raised[ab]}</td>
                <td>{signed(mod(final[ab] + raised[ab]))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <LevelBoosts build={build} update={update} />
    </div>
  );
}

// Character level, for the ability increases every 4 levels.
const levelOf = (build) => build.classes.filter((k) => (k.track ?? 1) === 1).reduce((s, k) => s + (Number(k.levels) || 0), 0);
/** The increase picked at 4th, 8th and later levels, one per 4 levels reached. */
const boostsOf = (build) => Array.from({ length: Math.floor(levelOf(build) / 4) }, (_, i) => build.choices.levelBoosts?.[i] || '');

/** The +1 to an ability score at 4th, 8th, 12th, 16th and 20th level, for a character made above 3rd level. */
function LevelBoosts({ build, update }) {
  const boosts = boostsOf(build);
  if (!boosts.length) return null;
  const set = (i, value) => update({ choices: { ...build.choices, levelBoosts: boosts.map((x, j) => (j === i ? value : x)) } });
  return (
    <fieldset className="form level-boosts">
      <legend>Ability score increases</legend>
      <p className="muted small">Every 4th level, one ability score goes up by 1. Pick “Already in my scores” if you added it to a base score yourself.</p>
      {boosts.map((value, i) => (
        <label key={i} className="inline-label">
          {4 * (i + 1)}th level
          <select value={value} onChange={(e) => set(i, e.target.value)}>
            <option value="">Choose…</option>
            {ABILITIES.map((ab) => <option key={ab} value={ab}>+1 {ABILITY_NAMES[ab]}</option>)}
            <option value="base">Already in my scores</option>
          </select>
        </label>
      ))}
    </fieldset>
  );
}

/** How many hit points each level after 1st gives: the Core Rulebook's average, or the full die if the table plays that way. */
function HpMethod({ build, update }) {
  return (
    <fieldset className="form">
      <legend>Hit points</legend>
      <label className="inline-label">
        Each level after 1st
        <select value={build.choices.hpMethod || 'average'} disabled={Boolean(build.hpRule)} onChange={(e) => update({ choices: { ...build.choices, hpMethod: e.target.value } })}>
          <option value="average">Half the die + 1 (the Core Rulebook’s average)</option>
          <option value="max">The full die (maximum hit points)</option>
        </select>
      </label>
      <p className="muted small">{build.hpRule ? 'Your GM set this for the campaign.' : '1st level always gets the full die. Use whatever your table plays with.'}</p>
    </fieldset>
  );
}

/** Step 3: one or more classes and their levels, with a second set for gestalt. */
export function ClassesStep({ build, update, options, classesById, optionsLoading }) {
  const tracks = build.gestalt ? [1, 2] : [1];

  const base = options.races.find((r) => r.id === build.raceId);
  const race = base && raceWithOptions(base, base.id, build.choices);
  const setClasses = (classes) => update({
    classes,
    choices: { ...build.choices, favored: build.choices.favored.filter((f) => classes.some((c) => c.id === f.classId)) },
  });
  const setGestalt = (gestalt) =>
    update({ gestalt, classes: gestalt ? build.classes : build.classes.filter((c) => (c.track ?? 1) === 1) });

  return (
    <div className="form">
      <label className="checkbox">
        <input type="checkbox" checked={build.gestalt} onChange={(e) => setGestalt(e.target.checked)} />
        Gestalt: level two sets of classes side by side and keep the better numbers from each
      </label>
      {tracks.map((track) => (
        <ClassTrack
          key={track}
          track={track}
          label={build.gestalt ? `Classes, set ${track}` : 'Classes'}
          build={build}
          options={options}
          classesById={classesById}
          onChange={setClasses}
          update={update}
          optionsLoading={optionsLoading}
        />
      ))}
      <MythicLevels build={build} update={update} />
      <LevelBoosts build={build} update={update} />
      <HpMethod build={build} update={update} />
      <FavoredClasses race={race} build={build} update={update} classesById={classesById} />
      <WeaponTraining build={build} update={update} />
    </div>
  );
}

function ClassTrack({ track, label, build, options, classesById, onChange, update, optionsLoading }) {
  const [adding, setAdding] = useState('');
  const mine = build.classes.filter((c) => (c.track ?? 1) === track);
  const total = mine.reduce((s, c) => s + c.levels, 0);
  const taken = new Set(build.classes.map((c) => c.id));
  const groups = Object.entries(
    options.classes.reduce((g, c) => ({ ...g, [c.category]: [...(g[c.category] || []), c] }), {}),
  ).sort(([a], [b]) => a.localeCompare(b));

  const setLevels = (id, levels) =>
    onChange(build.classes.map((c) => (c.id === id ? { ...c, levels: Math.min(20, Math.max(1, levels || 1)) } : c)));
  const remove = (id) => onChange(build.classes.filter((c) => c.id !== id));
  const add = () => {
    if (!adding) return;
    onChange([...build.classes, { id: adding, levels: 1, track }]);
    setAdding('');
  };

  return (
    <fieldset className="class-track">
      <legend>
        {label} <span className="muted small">(level {total})</span>
      </legend>
      {mine.length === 0 && <p className="muted">No classes yet.</p>}
      <ul className="class-list">
        {mine.map((c) => {
          const info = classesById[c.id];
          if (!info) return null;
          const good = Object.entries(info.saves || {}).filter(([, v]) => v === 'good').map(([s]) => s).join(', ');
          return (
            <li key={c.id}>
              <div>
                <Link to={`/rules/entry/${c.id}`} target="_blank" className="choice-name">
                  {info.name}
                </Link>
                <small className="muted">
                  {' '}
                  {info.hitDie} · {info.bab} BAB · good {good || 'none'} · {info.skillRanksPerLevel ?? 2} skill ranks
                </small>
              </div>
              <label className="inline-label">
                Levels
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={c.levels}
                  onChange={(e) => setLevels(c.id, Number.parseInt(e.target.value, 10))}
                />
              </label>
              <button type="button" className="link-button" onClick={() => remove(c.id)} aria-label={`Remove ${info.name}`}>
                Remove
              </button>
              <ArchetypePicker cls={info} build={build} update={update} />
              <ClassChoices cls={info} levels={c.levels} build={build} update={update} loading={optionsLoading} />
            </li>
          );
        })}
      </ul>
      <div className="add-row">
        <label className="inline-label">
          Add a class
          <select value={adding} onChange={(e) => setAdding(e.target.value)}>
            <option value="">Choose…</option>
            {groups.map(([category, list]) => (
              <optgroup key={category} label={`${category.charAt(0).toUpperCase()}${category.slice(1)} classes`}>
                {list.map((c) => (
                  <option key={c.id} value={c.id} disabled={taken.has(c.id)}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <button type="button" className="button small" onClick={add} disabled={!adding}>
          Add
        </button>
      </div>
    </fieldset>
  );
}

const SKILLS_WITH_KINDS = ['Craft', 'Perform', 'Profession'];

/** Step 4: skill ranks, with live totals from the preview. */
export function SkillsStep({ build, update, sheet }) {
  const [kindSkill, setKindSkill] = useState('Craft');
  const [kind, setKind] = useState('');
  if (!sheet) return <p className="muted">Choose {stillNeeded(build)} first, so the creator knows your skill ranks.</p>;

  const setRanks = (name, ranks) => {
    const skills = { ...build.skills };
    if (ranks > 0) skills[name] = ranks;
    else delete skills[name];
    update({ skills });
  };
  const addKind = (e) => {
    e.preventDefault();
    const name = `${kindSkill} (${kind.trim().toLowerCase()})`;
    if (!kind.trim() || name in build.skills) return;
    update({ skills: { ...build.skills, [name]: 1 } });
    setKind('');
  };

  const { spent, available } = sheet.skillRanks;
  return (
    <div>
      <p className={spent > available ? 'over-budget' : 'muted'} aria-live="polite">
        {spent} of {available} skill ranks spent. At most {sheet.level} in any one skill.
      </p>
      <table className="table skill-table">
        <thead>
          <tr>
            <th scope="col">Skill</th>
            <th scope="col">Ranks</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {sheet.skills.map((k) => (
            <tr key={k.name}>
              <th scope="row">
                {k.classSkill && (
                  <span className="class-skill" title="Class skill: +3 once it has a rank">
                    ●
                  </span>
                )}{' '}
                {k.name} <span className="muted small">{k.ability}</span>
              </th>
              <td>
                <input
                  type="number"
                  min="0"
                  max={sheet.level}
                  value={build.skills[k.name] || 0}
                  onChange={(e) => setRanks(k.name, Math.max(0, Number.parseInt(e.target.value, 10) || 0))}
                  aria-label={`${k.name} ranks`}
                  className="score-input"
                />
              </td>
              <td>{k.usable ? signed(k.total) : <span title="Needs at least one rank">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="add-row" onSubmit={addKind}>
        <label className="inline-label">
          Add a
          <select value={kindSkill} onChange={(e) => setKindSkill(e.target.value)}>
            {SKILLS_WITH_KINDS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="inline-label">
          skill for
          <input value={kind} onChange={(e) => setKind(e.target.value)} placeholder="Like alchemy" maxLength={30} />
        </label>
        <button className="button small" disabled={!kind.trim()}>
          Add
        </button>
      </form>
      <Languages build={build} update={update} sheet={sheet} />
    </div>
  );
}

/** The languages the character speaks, and a pick for each bonus language from Intelligence and Linguistics. */
function Languages({ build, update, sheet }) {
  const l = sheet.languages;
  if (!l) return null;
  const picks = build.choices.languages || [];
  const setPick = (i, value) => {
    const next = [...picks];
    next[i] = value;
    update({ choices: { ...build.choices, languages: next.filter(Boolean) } });
  };
  const start = l.known.filter((x) => !l.picked.includes(x));
  return (
    <fieldset className="languages-pick">
      <legend>Languages</legend>
      <p>Speaks {start.join(', ')}.</p>
      {l.slots > 0 ? (
        <>
          <p className="muted small">{l.slots} bonus language{l.slots === 1 ? '' : 's'}: one for each point of Intelligence bonus (from the race’s list) and each rank of Linguistics (any language).</p>
          <div className="edit-row">
            {Array.from({ length: l.slots }, (_, i) => (
              <select key={i} value={picks[i] || ''} onChange={(e) => setPick(i, e.target.value)} aria-label={`Bonus language ${i + 1}`}>
                <option value="">Pick a language…</option>
                {l.options.filter((o) => o === picks[i] || !picks.includes(o)).map((o) => <option key={o}>{o}</option>)}
              </select>
            ))}
          </div>
        </>
      ) : <p className="muted small">No bonus languages: those come from an Intelligence bonus or ranks in Linguistics.</p>}
    </fieldset>
  );
}

// The books with player feats, most used first. Mythic Adventures and the Bestiary are left to "All books".
const FEAT_BOOKS = [
  'Core Rulebook', "Advanced Player's Guide", 'Ultimate Combat', 'Ultimate Magic', 'Advanced Race Guide',
  'Advanced Class Guide', 'Ultimate Campaign', 'Occult Adventures', 'Ultimate Wilderness', 'Ultimate Intrigue',
  'Mythic Adventures',
];
// Feat types, as tagged in the rules library.
const FEAT_TYPES = [
  ['combat', 'Combat'], ['general', 'General'], ['metamagic', 'Metamagic'], ['teamwork', 'Teamwork'],
  ['item-creation', 'Item creation'], ['critical', 'Critical'], ['style', 'Style'], ['story', 'Story'],
  ['mythic', 'Mythic'],
];
const FEATS_PER_PAGE = 40;

/** Step 5: feats. Browse them A to Z by book and type, or search by name and rule text. */
export function FeatsStep({ build, update, sheet }) {
  const [text, setText] = useState('');
  const [searchFor, setSearchFor] = useState('');
  const [book, setBook] = useState('Core Rulebook');
  const [type, setType] = useState('');
  const [page, setPage] = useState(0);
  // Waits until typing pauses before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearchFor(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const params = new URLSearchParams({ kind: 'feat', limit: FEATS_PER_PAGE, offset: page * FEATS_PER_PAGE });
  if (searchFor) params.set('q', searchFor);
  if (book) params.set('book', book);
  if (type) params.set('tag', type);
  const results = useApi(`/rules/search?${params}`);
  const total = results.data?.total ?? 0;
  const from = page * FEATS_PER_PAGE;

  // Any change to the search or filters starts again from the first page.
  const changeTo = (set) => (e) => {
    set(e.target.value);
    setPage(0);
  };

  const add = (feat) =>
    update({ feats: [...build.feats, { id: feat.id, choice: '' }], featNames: { ...build.featNames, [feat.id]: feat.name } });
  const remove = (index) => update({ feats: build.feats.filter((_, i) => i !== index) });
  const setChoice = (index, choice) => update({ feats: build.feats.map((f, i) => (i === index ? { ...f, choice } : f)) });
  // Feats with a choice, like Skill Focus, and feats the rules let you take again, like Extra Hex, can be added again.
  const taken = (id) => !featChoice(id) && !repeatable(id) && build.feats.some((f) => f.id === id);
  const again = (id) => repeatable(id) && !featChoice(id) && build.feats.some((f) => f.id === id);

  return (
    <div>
      {sheet && (
        <p className={sheet.featSlots.chosen > sheet.featSlots.available ? 'over-budget' : 'muted'} aria-live="polite">
          {sheet.featSlots.chosen} of {sheet.featSlots.available} feats chosen.
          {sheet.mythic && ` That includes ${sheet.mythic.featSlots} from mythic tiers, for mythic feats or regular ones.`}
        </p>
      )}
      {sheet && sheet.featSlots.chosen >= sheet.featSlots.available && (
        <p className="small muted">Need more? Bonus feats from your GM or a house rule are added as a custom trait on the character sheet, and then show up here.</p>
      )}
      {sheet?.mythic && (
        <p className="small">
          <button type="button" className="link-button" onClick={() => { setBook('Mythic Adventures'); setType(''); setText(''); setPage(0); }}>
            Show mythic feats
          </button>
        </p>
      )}
      <ul className="chosen-list">
        {build.feats.map(({ id, choice }, i) => {
          const name = build.featNames[id] || id;
          const kind = featChoice(id);
          return (
            <li key={`${id}|${i}`}>
              <Link to={`/rules/entry/${id}`} target="_blank">
                {name}
              </Link>
              {kind && (
                <FeatChoiceInput kind={kind} featId={id} build={build} value={choice} onChange={(v) => setChoice(i, v)} label={`${name}: choose ${aOrAn(kind)} ${kind}`}
                  taken={build.feats.filter((f, n) => n !== i && f.id === id).map((f) => f.choice)} />
              )}
              <button type="button" className="link-button" onClick={() => remove(i)} aria-label={`Remove ${name}${choice ? ` (${choice})` : ''}`}>
                Remove
              </button>
            </li>
          );
        })}
        {!build.feats.length && <li className="muted">No feats yet.</li>}
      </ul>

      <div className="feat-filters">
        <label className="form-label feat-search">
          Search feats
          <input type="search" value={text} onChange={changeTo(setText)} placeholder="Like power attack" />
        </label>
        <label className="form-label">
          Book
          <select value={book} onChange={changeTo(setBook)}>
            <option value="">All books</option>
            {FEAT_BOOKS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
        <label className="form-label">
          Type
          <select value={type} onChange={changeTo(setType)}>
            <option value="">Any type</option>
            {FEAT_TYPES.map(([tag, label]) => <option key={tag} value={tag}>{label}</option>)}
          </select>
        </label>
      </div>

      {results.loading && !results.data && <Loading label="Finding feats…" />}
      <ErrorNote error={results.error} onRetry={results.reload} />
      {results.data && (
        <>
          <p className="muted" aria-live="polite">
            {total
              ? `Showing ${from + 1}–${Math.min(from + FEATS_PER_PAGE, total)} of ${total} feats${searchFor ? '' : ', A to Z'}.`
              : 'No feats match that. Try “All books” or “Any type”.'}
          </p>
          <ul className="rule-list compact">
            {results.data.results.map((f) => (
              <li key={f.id} className="search-pick">
                <div>
                  <Link to={`/rules/entry/${f.id}`} target="_blank" className="rule-name">
                    {f.name}
                  </Link>
                  <span className="muted rule-book">{f.source_book}</span>
                  {f.prerequisites && (
                    <p className="feat-prereq">
                      <strong>Needs:</strong> {f.prerequisites}
                    </p>
                  )}
                  {f.summary && <p className="rule-summary">{f.summary}</p>}
                </div>
                <button
                  type="button"
                  className="button small"
                  onClick={() => add(f)}
                  disabled={taken(f.id)}
                  aria-label={`Add ${f.name}`}
                >
                  {taken(f.id) ? 'Added' : again(f.id) ? 'Add again' : 'Add'}
                </button>
              </li>
            ))}
          </ul>
          {total > FEATS_PER_PAGE && (
            <div className="feat-pages">
              <button type="button" className="button ghost small" disabled={page === 0} onClick={() => setPage(page - 1)}>
                ← Previous
              </button>
              <span className="muted">Page {page + 1} of {Math.ceil(total / FEATS_PER_PAGE)}</span>
              <button type="button" className="button ghost small" disabled={from + FEATS_PER_PAGE >= total} onClick={() => setPage(page + 1)}>
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Turns an item from the equipment list into one for the build. */
const fromEquipment = ({ key, finessable, ...item }) => ({ ...item, enhancement: 0, equipped: true });

/** Step 6: armor, shield, weapons and other gear. */
export function GearStep({ build, update, options }) {
  const [weaponKey, setWeaponKey] = useState('');
  const [gearName, setGearName] = useState('');
  const findByName = (name) => options.equipment.find((e) => e.name === name);

  const armor = build.items.find((i) => i.category === 'armor');
  const shield = build.items.find((i) => i.category === 'shield');
  const weapons = build.items.map((item, index) => ({ item, index })).filter(({ item }) => item.category === 'weapon');
  const gear = build.items.map((item, index) => ({ item, index })).filter(({ item }) => item.category === 'gear');

  const setItems = (items) => update({ items });
  // Swaps the worn armor or shield for another one, or none.
  const wear = (category, key) => {
    const rest = build.items.filter((i) => i.category !== category);
    const chosen = options.equipment.find((e) => e.key === key && e.category === category);
    setItems(chosen ? [...rest, fromEquipment(chosen)] : rest);
  };
  const changeItem = (index, changes) => setItems(build.items.map((i, n) => (n === index ? { ...i, ...changes } : i)));
  const removeItem = (index) => setItems(build.items.filter((_, n) => n !== index));
  const addWeapon = () => {
    const w = options.equipment.find((e) => e.key === weaponKey && e.category === 'weapon');
    if (!w) return;
    setItems([...build.items, { ...fromEquipment(w), attackAbility: w.ranged ? 'dex' : 'str' }]);
    setWeaponKey('');
  };
  const addGear = (e) => {
    e.preventDefault();
    if (!gearName.trim()) return;
    // A magic item typed by name, like "cloak of resistance +1", goes in with its bonuses.
    const typed = Object.values(MAGIC_ITEMS).find((m) => m.name.toLowerCase() === gearName.trim().toLowerCase());
    setItems([...build.items, typed ? magicFor(typed.key) : { name: gearName.trim(), category: 'gear', equipped: true }]);
    setGearName('');
  };
  const [magicKey, setMagicKey] = useState('');
  // Only what a build saves: no price or library fields.
  const magicFor = (key) => {
    const { priceCp: _p, enhancement: _e, description: _d, unknownName: _u, ...item } = magicItem(key);
    return item;
  };
  const addMagic = () => {
    if (!magicKey) return;
    setItems([...build.items, magicFor(magicKey)]);
    setMagicKey('');
  };

  return (
    <div className="form">
      <div className="gear-pair">
        {[['armor', 'Armor', armor], ['shield', 'Shield', shield]].map(([cat, label, worn]) => (
          <div key={cat}>
            <label>
              {label}
              <select value={worn ? findByName(worn.name)?.key ?? '' : ''} onChange={(e) => wear(cat, e.target.value)}>
                <option value="">None</option>
                {GEAR_GROUPS[cat].map(([group, list]) => (
                  <optgroup key={group} label={group}>
                    {list.map((e) => (
                      <option key={e.key} value={e.key}>
                        {e.name} (+{e.armorBonus}
                        {e.maxDex != null ? `, max Dex ${e.maxDex}` : ''})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {worn && (
              <label className="inline-label">
                Enhancement
                <EnhancementSelect
                  value={worn.enhancement || 0}
                  onChange={(n) => changeItem(build.items.indexOf(worn), { enhancement: n })}
                />
              </label>
            )}
            {worn && <MaterialSelect category={cat} value={worn.material} onChange={(material) => changeItem(build.items.indexOf(worn), { material })} />}
          </div>
        ))}
      </div>

      <fieldset>
        <legend>Weapons</legend>
        <ul className="class-list">
          {weapons.map(({ item, index }) => {
            const info = findByName(item.name);
            const canUseDex = item.ranged || info?.finessable;
            return (
              <li key={index}>
                <div>
                  <span className="choice-name">{item.name}</span>{' '}
                  <small className="muted">
                    {item.damageDice} · {item.crit}
                    {item.twoHanded ? ' · two-handed' : ''}
                  </small>
                </div>
                <label className="inline-label">
                  Enhancement
                  <EnhancementSelect value={item.enhancement || 0} onChange={(n) => changeItem(index, { enhancement: n })} />
                </label>
                <MaterialSelect category="weapon" value={item.material} onChange={(material) => changeItem(index, { material })} />
                {canUseDex && !item.ranged && (
                  <label className="inline-label">
                    Attack with
                    <select value={item.attackAbility || 'str'} onChange={(e) => changeItem(index, { attackAbility: e.target.value })}>
                      <option value="str">Str</option>
                      <option value="dex">Dex (Weapon Finesse)</option>
                    </select>
                  </label>
                )}
                {info && !info.ranged && !info.twoHanded && info.proficiency && !(info.finessable && !FINESSE.includes(info.name)) && (
                  <label className="checkbox">
                    <input type="checkbox" checked={Boolean(item.twoHanded)} onChange={(e) => changeItem(index, { twoHanded: e.target.checked })} />{' '}
                    Two hands (1½× Str damage)
                  </label>
                )}
                <button type="button" className="link-button" onClick={() => removeItem(index)} aria-label={`Remove ${item.name}`}>
                  Remove
                </button>
              </li>
            );
          })}
          {!weapons.length && <li className="muted">No weapons yet.</li>}
        </ul>
        <div className="add-row">
          <label className="inline-label">
            Add a weapon
            <select value={weaponKey} onChange={(e) => setWeaponKey(e.target.value)}>
              <option value="">Choose…</option>
              {GEAR_GROUPS.weapon.map(([group, list]) => (
                <optgroup key={group} label={group}>
                  {list.map((w) => (
                    <option key={w.key} value={w.key}>
                      {w.name} ({w.damageDice}, {w.crit})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <button type="button" className="button small" onClick={addWeapon} disabled={!weaponKey}>
            Add
          </button>
        </div>
      </fieldset>

      <fieldset>
        <legend>Magic items and other gear</legend>
        <ul className="chosen-list">
          {gear.map(({ item, index }) => (
            <li key={index}>
              {item.name}
              {item.bonuses?.length > 0 && <small className="muted"> · {describeBonuses(item.bonuses)}</small>}
              <button type="button" className="link-button" onClick={() => removeItem(index)} aria-label={`Remove ${item.name}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="add-row">
          <label className="inline-label">
            Add a magic item
            <select value={magicKey} onChange={(e) => setMagicKey(e.target.value)}>
              <option value="">Choose…</option>
              {MAGIC_GROUPS.map(([group, items]) => (
                <optgroup key={group} label={group}>
                  {items.map((i) => <option key={i.key} value={i.key}>{i.name} ({i.price.toLocaleString('en-US')} gp)</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <button type="button" className="button small" onClick={addMagic} disabled={!magicKey}>
            Add
          </button>
        </div>
        <form className="add-row" onSubmit={addGear}>
          <label className="inline-label">
            Add gear
            <input value={gearName} onChange={(e) => setGearName(e.target.value)} placeholder="Like rope, 50 ft." maxLength={100} />
          </label>
          <button className="button small" disabled={!gearName.trim()}>
            Add
          </button>
        </form>
      </fieldset>
    </div>
  );
}

function EnhancementSelect({ value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <option key={n} value={n}>
          {n ? `+${n}` : 'None'}
        </option>
      ))}
    </select>
  );
}
