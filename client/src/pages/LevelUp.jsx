import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { useRulesBase } from '../hooks/useRulesBase.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { Spread } from '../components/Book.jsx';
import { characterPath } from '../paths.js';
import { checkBuild } from '../../../shared/pf1e/build.js';
import { ABILITIES } from '../../../shared/pf1e/character.js';
import { abilityIncreaseAt, levelUpProblems } from '../../../shared/pf1e/advancement.js';
import { BASE_ABILITIES, MAX_TIER, MYTHIC_PATHS, boostCount, mythicTier, surgeDie } from '../../../shared/pf1e/mythic.js';
import { buildFromCharacter, toServer } from './CharacterCreator.jsx';
import { SkillsStep, FeatsStep } from '../creator/steps.jsx';
import { WeaponTraining } from '../creator/choices.jsx';
import { MythicStep, NewTierPicks, buildLevel } from '../creator/mythic.jsx';
import { ABILITY_NAMES, signed } from '../creator/format.js';
import { featuresWithArchetypes, pickedArchetypes } from '../../../shared/pf1e/archetypes.js';
import { useClassOptions } from '../hooks/useClassOptions.js';
import ClassChoices from '../creator/classChoices.jsx';
import { zeroLevelName } from '../../../shared/pf1e/words.js';

const ORDINAL = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

/** The Level up page: pick a class, see everything the new level gives, and make only that level's choices. */
export default function LevelUp() {
  const { characterId } = useParams();
  const character = useApi(`/characters/${characterId}`);
  const options = useApi('/rules/character-options');
  // The browser tab names who's leveling up.
  const name = character.data?.character.name;
  useEffect(() => {
    if (name) document.title = `Level up ${name} · Grimoire`;
  }, [name]);

  if (character.loading || options.loading) return <Loading />;
  const error = character.error || options.error;
  if (error) return <Spread left={<ErrorNote error={error} onRetry={() => { character.reload(); options.reload(); }} />} right={null} />;

  const ch = character.data.character;
  if (!ch.canEdit || !ch.progress.canLevelUp) {
    return (
      <Spread
        left={
          <>
            <h1 className="title small">Level up {ch.name}</h1>
            <p className="lede">{ch.canEdit ? ch.progress.reason : 'Only the character’s player or the GM can level them up.'}</p>
            <Link to={characterPath(ch)}>Back to {ch.name}</Link>
          </>
        }
        right={null}
      />
    );
  }
  return <LevelUpForm ch={ch} options={options.data} />;
}

/** Checks a build and works out its sheet, with a stand-in name so the numbers show even before every choice is made. */
function sheetFor(b, classesById, racesById) {
  const r = checkBuild(toServer(b), classesById, racesById);
  return { ...r, sheet: r.sheet || checkBuild({ ...toServer(b), name: b.name || 'Unnamed' }, classesById, racesById).sheet };
}

/**
 * The mythic part of the build after leveling up. start is the character's mythic picks before; edited holds what the
 * player picked on this page. Without a new tier, picks for it are dropped, so ticking and unticking leaves nothing behind.
 */
function mythicAfter(start, edited, tierNow, newLevel) {
  if (!start && !tierNow) return null;
  const m = edited || { path: '', tierLevels: [], feature: '', abilities: [], boosts: [] };
  const tierLevels = [...(start?.tierLevels || []), ...(tierNow ? [newLevel] : [])];
  return {
    ...m,
    tierLevels,
    abilities: (m.abilities || []).slice(0, tierLevels.length),
    boosts: (m.boosts || []).slice(0, boostCount(tierLevels.length)),
  };
}

/** Adds one level of the picked class to each set of classes (two sets for gestalt). */
function withPicks(classes, picks) {
  let next = classes.map((c) => ({ ...c }));
  for (const [track, id] of Object.entries(picks)) {
    if (!id) continue;
    const t = Number(track);
    const have = next.find((c) => c.id === id && (c.track ?? 1) === t);
    next = have ? next.map((c) => (c === have ? { ...c, levels: c.levels + 1 } : c)) : [...next, { id, levels: 1, track: t }];
  }
  return next;
}

function LevelUpForm({ ch, options }) {
  const navigate = useNavigate();
  const baseClasses = useMemo(() => Object.fromEntries(options.classes.map((c) => [c.id, c])), [options.classes]);
  const racesById = useMemo(() => Object.fromEntries(options.races.map((r) => [r.id, r])), [options.races]);
  const start = useMemo(() => buildFromCharacter(ch), [ch]);
  const level = buildLevel(start);
  const newLevel = level + 1;
  const tracks = start.gestalt ? [1, 2] : [1];

  // The player's own edits (skills, feats, mythic picks) live in build; the class, ability and tier picks are applied on top.
  const [build, setBuild] = useState(start);
  const [picks, setPicks] = useState({ 1: '', ...(start.gestalt && { 2: '' }) });
  // Each class's choices (bloodlines, rage powers), for the classes the character has and the one picked.
  const { classesById, loading: optionsLoading } = useClassOptions(baseClasses, [...start.classes.map((c) => c.id), ...Object.values(picks)]);
  const [boost, setBoost] = useState('');
  const [tierNow, setTierNow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const update = (changes) => setBuild((b) => ({ ...b, ...changes }));

  // A mythic character can gain a tier at this level; anyone else can become mythic, with their first tier here.
  const mythic = start.choices.mythic;
  const canGainTier = !mythic || mythicTier(mythic) < MAX_TIER;
  const newTier = mythicTier(mythic) + 1;
  const final = useMemo(() => {
    const abilities = { ...start.abilities };
    const m = build.choices.mythic;
    // The increase is kept as its own pick, so the base scores stay as they were made.
    const levelBoosts = Array.from({ length: Math.floor(newLevel / 4) }, (_, i) => start.choices.levelBoosts?.[i] || '');
    if (boost) levelBoosts[newLevel / 4 - 1] = boost;
    return {
      ...build,
      classes: withPicks(start.classes, picks),
      abilities,
      // Rolled scores, so raising a score past point buy doesn't count as overspending.
      abilityMethod: 'rolled',
      choices: {
        ...build.choices,
        mythic: mythicAfter(mythic, m, tierNow, newLevel),
        levelBoosts,
      },
    };
  }, [build, start, picks, boost, tierNow, mythic, newLevel]);

  const before = useMemo(() => sheetFor(start, classesById, racesById).sheet, [start, classesById, racesById]);
  const after = useMemo(() => sheetFor(final, classesById, racesById), [final, classesById, racesById]);

  const picked = tracks.every((t) => picks[t]);
  const problems = [
    ...tracks.filter((t) => !picks[t]).map((t) => (start.gestalt ? `Choose a class for gestalt set ${t}.` : 'Choose which class gains the level.')),
    // Before a class is picked, the ability increase is still listed, in the same words the full check uses.
    ...(picked ? [...after.problems, ...levelUpProblems(toServer(start), toServer(final))]
      : abilityIncreaseAt(newLevel) && !boost ? [`Level ${newLevel} raises one ability score by 1. Choose which.`] : []),
  ];
  const unique = [...new Set(problems)];

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const { character: saved } = await api(`/characters/${ch.id}/level-up`, { method: 'POST', body: toServer(final) });
      navigate(characterPath(saved), { state: { notice: `${saved.name} is now level ${newLevel}!` } });
    } catch (err) {
      setSaveError(err);
      setSaving(false);
    }
  };

  const newFeats = after.sheet && before ? after.sheet.featSlots.available - before.featSlots.available : 0;
  const left = (
    <div className="level-up">
      <p className="eyebrow"><Link to={characterPath(ch)}>Back to {ch.name}</Link></p>
      <h1 className="title small">Level up to {ORDINAL(newLevel)}</h1>

      {tracks.map((track) => (
        <ClassPick key={track} track={track} gestalt={start.gestalt} start={start} options={options} classesById={classesById}
          value={picks[track]} onChange={(id) => setPicks((p) => ({ ...p, [track]: id }))} />
      ))}

      {abilityIncreaseAt(newLevel) && (
        <fieldset className="form">
          <legend>Ability score increase</legend>
          <p className="muted small">Every 4th level, one ability score goes up by 1.</p>
          <label className="inline-label">
            +1 to
            <select value={boost} onChange={(e) => setBoost(e.target.value)}>
              <option value="">Choose…</option>
              {ABILITIES.map((ab) => (
                <option key={ab} value={ab}>{ABILITY_NAMES[ab]} ({before?.abilities?.[ab]?.score ?? start.abilities[ab]} → {(before?.abilities?.[ab]?.score ?? start.abilities[ab]) + 1})</option>
              ))}
            </select>
          </label>
        </fieldset>
      )}

      {canGainTier && (
        <label className="checkbox tier-now">
          <input type="checkbox" checked={tierNow} onChange={(e) => setTierNow(e.target.checked)} />
          {mythic
            ? `${ch.name} gained a mythic tier at this level (tier ${newTier})`
            : `${ch.name} became mythic at this level (their first mythic tier)`}
        </label>
      )}

      {picked && (
        <>
          <section className="level-choice">
            <h2>Skill ranks</h2>
            <SkillsStep build={final} update={update} sheet={after.sheet} />
          </section>
          {newFeats > 0 && (
            <section className="level-choice">
              <h2>{newFeats === 1 ? 'A new feat' : `${newFeats} new feats`}</h2>
              <FeatsStep build={final} update={update} sheet={after.sheet} />
            </section>
          )}
          <WeaponTraining build={final} update={update} />
          {Object.entries(picks).filter(([, id]) => id).map(([track, id]) => {
            const c = final.classes.find((k) => k.id === id && (k.track ?? 1) === Number(track));
            const info = classesById[id];
            if (!c || !info) return null;
            return (
              <section key={track} className="level-choice">
                <ClassChoices cls={info} levels={c.levels} build={final} update={update} fresh={c.levels} loading={optionsLoading} />
              </section>
            );
          })}
          {tierNow && (
            <section className="level-choice">
              <h2>{mythic ? `Mythic tier ${newTier}` : 'Becoming mythic'}</h2>
              {mythic
                ? <NewTierPicks build={final} update={update} options={options} />
                : <MythicStep build={final} update={update} options={options} />}
            </section>
          )}
        </>
      )}
    </div>
  );

  const right = (
    <aside className="level-gains">
      <h2>What {ch.name} gets</h2>
      {!picked ? (
        <p className="muted">Choose a class to see everything level {newLevel} gives.</p>
      ) : (
        <Gains before={before} after={after.sheet} final={final} start={start} picks={picks} classesById={classesById}
          boost={boost} tierNow={tierNow} newLevel={newLevel} />
      )}
      {unique.length > 0 ? (
        <div className="preview-problems">
          <p className="small">Still to do:</p>
          <ul>{unique.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      ) : (
        <p className="preview-ready">Ready to level up.</p>
      )}
      <ErrorNote error={saveError} />
      <button type="button" className="button level-up-button" onClick={save} disabled={saving || unique.length > 0}>
        {saving ? 'Leveling up…' : `Level up to ${ORDINAL(newLevel)}`}
      </button>
    </aside>
  );
  return <Spread className="creator-spread" left={left} right={right} />;
}

/** Which class gains the level: one the character has, or a new one to multiclass into. */
function ClassPick({ track, gestalt, start, options, classesById, value, onChange }) {
  const mine = start.classes.filter((c) => (c.track ?? 1) === track);
  // "A new class" stays chosen while the player picks which one from the list.
  const [newOpen, setNewOpen] = useState(false);
  const isNew = newOpen || Boolean(value && !mine.some((c) => c.id === value));
  const taken = new Set(start.classes.map((c) => c.id));
  const groups = Object.entries(
    options.classes.filter((c) => !taken.has(c.id)).reduce((g, c) => ({ ...g, [c.category]: [...(g[c.category] || []), c] }), {}),
  ).sort(([a], [b]) => a.localeCompare(b));

  return (
    <fieldset className="form">
      <legend>{gestalt ? `Class for gestalt set ${track}` : 'Which class gains the level?'}</legend>
      <div className="choice-grid">
        {mine.map((c) => (
          <label key={c.id} className={`choice ${value === c.id ? 'chosen' : ''}`}>
            <input type="radio" name={`class-${track}`} checked={!isNew && value === c.id} onChange={() => { setNewOpen(false); onChange(c.id); }} />
            <span className="choice-name">{classesById[c.id]?.name}</span>
            <small>Level {c.levels} → {c.levels + 1}</small>
          </label>
        ))}
        <label className={`choice ${isNew ? 'chosen' : ''}`}>
          <input type="radio" name={`class-${track}`} checked={isNew} onChange={() => { setNewOpen(true); onChange(''); }} />
          <span className="choice-name">A new class</span>
          <small>Multiclass: take a 1st level in another class.</small>
        </label>
      </div>
      {isNew && (
        <label className="inline-label new-class">
          New class
          <select value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">Choose a class…</option>
            {groups.map(([category, list]) => (
              <optgroup key={category} label={category === 'base' ? 'Base classes' : `${category[0].toUpperCase()}${category.slice(1)} classes`}>
                {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      )}
      {isNew && classesById[value]?.prestige && (
        <p className="small muted">Prestige classes have requirements. Check with your GM that {classesById[value].name} is open to you.</p>
      )}
    </fieldset>
  );
}

/** Everything the new level gives: numbers that go up, class features, spells and mythic powers. */
function Gains({ before, after, final, start, picks, classesById, boost, tierNow, newLevel }) {
  const rulesBase = useRulesBase();
  if (!after) return null;
  const rows = [
    ['Hit points', before.hp.max, after.hp.max],
    ['Base attack', before.bab, after.bab, true],
    ['Fortitude', before.saves.fortitude, after.saves.fortitude, true],
    ['Reflex', before.saves.reflex, after.saves.reflex, true],
    ['Will', before.saves.will, after.saves.will, true],
    ['Initiative', before.initiative, after.initiative, true],
    ['CMB', before.cmb, after.cmb, true],
    ['CMD', before.cmd, after.cmd],
    ['Skill ranks', before.skillRanks.available, after.skillRanks.available],
    ['Feats', before.featSlots.available, after.featSlots.available],
  ].filter(([, a, b]) => a !== b);
  const show = (n, sign) => (sign ? signed(n) : n);

  return (
    <>
      <ul className="gain-classes">
        {Object.entries(picks).filter(([, id]) => id).map(([track, id]) => {
          const c = final.classes.find((k) => k.id === id && (k.track ?? 1) === Number(track));
          return <ClassGains key={track} classId={id} name={classesById[id]?.name} classLevel={c?.levels} rulesBase={rulesBase}
            archetypes={pickedArchetypes(classesById[id], final.choices)} />;
        })}
      </ul>
      {rows.length > 0 && (
        <table className="table gain-table">
          <tbody>
            {rows.map(([label, a, b, sign]) => (
              <tr key={label}>
                <th>{label}</th>
                <td className="muted">{show(a, sign)}</td>
                <td>→ <strong>{show(b, sign)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {boost && <p>+1 {ABILITY_NAMES[boost]}, from the ability increase at level {newLevel}.</p>}
      <SpellGains before={before.spells} after={after.spells} />
      {tierNow && <TierGains mythic={final.choices.mythic} rulesBase={rulesBase} />}
      {start.choices.favored.some((f) => Object.values(picks).includes(f.classId)) && (
        <p className="small muted">Favored class: the extra HP or skill rank is already counted.</p>
      )}
    </>
  );
}

/** The class features the picked class gets at its new level, from the rules library's class table and any archetype. */
function ClassGains({ classId, name, classLevel, rulesBase, archetypes = [] }) {
  const entry = useApi(`/rules/entries/${classId}`);
  const table = (entry.data?.entry?.data?.progression?.features || []).map((f) => ({ ...f, level: Number(f.level) }));
  const features = featuresWithArchetypes(table, classLevel, archetypes).filter((f) => f.level === classLevel);
  return (
    <li>
      <h3>{name} {classLevel}</h3>
      {entry.loading ? (
        <Loading label="Reading the class table…" />
      ) : features.length ? (
        <ul className="feature-list">
          {features.map((f) => <li key={f.name}>{f.name}{f.archetype && <span className="muted small"> ({f.archetype})</span>}</li>)}
        </ul>
      ) : (
        <p className="muted small">No new class features at this level.</p>
      )}
      <p className="small"><Link to={`${rulesBase}/entry/${classId}`} target="_blank">Read the {name} rules</Link></p>
    </li>
  );
}

/** Spells per day that go up or appear for the first time. */
function SpellGains({ before = [], after = [] }) {
  const changes = after.flatMap((c) => {
    const old = before.find((b) => b.className === c.className);
    return c.levels
      .map((l) => ({ ...l, was: old?.levels.find((o) => o.level === l.level)?.perDay ?? 0 }))
      .filter((l) => l.perDay !== l.was)
      .map((l) => `${c.className}: ${l.level === 0 ? zeroLevelName(c.classId).toLowerCase() : `${ORDINAL(l.level)}-level spells`} ${l.was} → ${l.perDay} a day`);
  });
  if (!changes.length) return null;
  // Spontaneous casters also learn new spells as they level, which are added on the sheet.
  const learners = after.filter((c) => c.spontaneous && changes.some((x) => x.startsWith(`${c.className}:`))).map((c) => c.className);
  return (
    <>
      <h3>Spells</h3>
      <ul className="feature-list">{changes.map((c) => <li key={c}>{c}</li>)}</ul>
      {learners.length > 0 && (
        <p className="small muted">New {learners.join(' and ')} spells you learn go on the sheet afterwards, with Add or remove spells under Spells.</p>
      )}
    </>
  );
}

/** What a new mythic tier gives. */
function TierGains({ mythic, rulesBase }) {
  const tier = mythicTier(mythic);
  const path = MYTHIC_PATHS[mythic.path];
  const surgeChange = surgeDie(tier) !== surgeDie(tier - 1);
  return (
    <>
      <h3>Mythic tier {tier}</h3>
      <ul className="feature-list">
        {path && <li>+{path.hp} hit points ({path.name})</li>}
        <li>+2 mythic power a day</li>
        <li>A new path ability</li>
        {tier % 2 === 1 && <li>A mythic feat (an extra feat slot)</li>}
        {boostCount(tier) > boostCount(tier - 1) && <li>+2 to an ability score of your choice</li>}
        {surgeChange && <li>Surge die grows to {surgeDie(tier)}</li>}
        {BASE_ABILITIES.filter((b) => b.tier === tier).map((b) => (
          <li key={b.id}><Link to={`${rulesBase}/entry/${b.id}`} target="_blank">{b.name}</Link>: {b.text}</li>
        ))}
        {tier === MAX_TIER && path && <li>{path.capstone.name}, your path’s capstone</li>}
      </ul>
    </>
  );
}
