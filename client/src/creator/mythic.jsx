// The mythic parts of the character creator: the Mythic checkbox with the tier and when each was gained (in the
// Classes step), and the Mythic step where the player picks a path, its 1st-tier feature, ability boosts and path abilities.
import { Link } from 'react-router-dom';
import { ABILITIES } from '../../../shared/pf1e/character.js';
import { MAX_TIER, boostCount, mythicTier, timesAllowed, pathPickFor } from '../../../shared/pf1e/mythic.js';
import { ABILITY_NAMES } from './format.js';

const EMPTY_MYTHIC = { path: '', tierLevels: [], feature: '', abilities: [], boosts: [] };
const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];

/** The character's level: the total of the first set of classes (gestalt sets always match). */
export const buildLevel = (build) =>
  build.classes.filter((c) => (c.track ?? 1) === 1).reduce((s, c) => s + (c.levels || 0), 0);

/**
 * The Mythic checkbox, and when it's on, the tier and the level each tier was gained at.
 * Tiers come from mythic trials, not levels, so a 5th-level character can gain all of theirs at 5th.
 */
export function MythicLevels({ build, update }) {
  const mythic = build.choices.mythic;
  const level = buildLevel(build);
  const setMythic = (next) => update({ choices: { ...build.choices, mythic: next } });
  // Losing a tier drops the picks that went with it.
  const setLevels = (tierLevels) => {
    const sorted = [...tierLevels].sort((a, b) => a - b);
    setMythic({ ...mythic, tierLevels: sorted, abilities: mythic.abilities.slice(0, sorted.length), boosts: mythic.boosts.slice(0, boostCount(sorted.length)) });
  };
  // New tiers are gained at the character's current level.
  const setTier = (tier) => {
    const now = mythic.tierLevels;
    setLevels(tier > now.length ? [...now, ...Array(tier - now.length).fill(level)] : now.slice(0, tier));
  };
  const setTierLevel = (i, lvl) => setLevels(mythic.tierLevels.map((l, n) => (n === i ? lvl : l)));

  return (
    <>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={Boolean(mythic)}
          onChange={(e) => setMythic(e.target.checked ? { ...EMPTY_MYTHIC, tierLevels: level ? [level] : [] } : null)}
        />
        Mythic: your character has mythic tiers, from Mythic Adventures
      </label>
      {mythic && (
        <fieldset className="mythic-levels">
          <legend>
            Mythic tiers <span className="muted small">(tier {mythicTier(mythic)} of {MAX_TIER})</span>
          </legend>
          {level === 0 ? (
            <p className="muted">Add a class first, then say which tier your character is.</p>
          ) : (
            <>
              <label className="inline-label">
                Mythic tier
                <select value={mythic.tierLevels.length} onChange={(e) => setTier(Number(e.target.value))}>
                  {Array.from({ length: MAX_TIER }, (_, i) => i + 1).map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <p className="muted small">
                Tiers come from mythic trials, so they don’t have to line up with levels. Each one starts at your current level;
                change it if your character gained it earlier.
              </p>
              <ul className="tier-levels">
                {mythic.tierLevels.map((lvl, i) => (
                  <li key={i}>
                    <label className="inline-label">
                      {ORDINAL[i + 1]} tier gained at level
                      <select value={lvl} onChange={(e) => setTierLevel(i, Number(e.target.value))}>
                        {Array.from({ length: level }, (_, n) => n + 1).map((l) => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </fieldset>
      )}
    </>
  );
}

/**
 * Only the picks a newly gained tier gives, for the Level up page: its path ability, and +2 to an ability at an even tier.
 * Earlier picks and the path stay as they are.
 */
export function NewTierPicks({ build, update, options }) {
  const mythic = build.choices.mythic;
  const tier = mythicTier(mythic);
  const path = (options.mythic || []).find((p) => p.key === mythic.path);
  const set = (changes) => update({ choices: { ...build.choices, mythic: { ...mythic, ...changes } } });
  if (!path) return null;
  const boostSlot = tier % 2 === 0 ? boostCount(tier) - 1 : null;
  return (
    <div className="form mythic-step">
      <p className="muted">{path.name} path. This tier gives one path ability{boostSlot !== null && ' and +2 to an ability score'}.</p>
      {boostSlot !== null && (
        <label className="inline-label">
          +2 to
          <select
            value={mythic.boosts[boostSlot] || ''}
            onChange={(e) => {
              const boosts = [...mythic.boosts];
              boosts[boostSlot] = e.target.value;
              set({ boosts });
            }}
          >
            <option value="">Choose…</option>
            {ABILITIES.map((ab) => <option key={ab} value={ab}>{ABILITY_NAMES[ab]}</option>)}
          </select>
        </label>
      )}
      <ol className="path-picks">
        <PathAbilityPick slot={tier - 1} path={path} mythic={mythic} onPick={(id) => {
          const abilities = Array.from({ length: tier }, (_, j) => mythic.abilities[j] || '');
          abilities[tier - 1] = id;
          const { [tier - 1]: _old, ...picks } = mythic.picks || {};
          set({ abilities, picks });
        }} onPickChoice={(v) => set({ picks: { ...(mythic.picks || {}), [tier - 1]: v } })} />
      </ol>
    </div>
  );
}

/** Step: the mythic path and what each tier lets the player choose. */
export function MythicStep({ build, update, options }) {
  const mythic = build.choices.mythic;
  if (!mythic) {
    return <p className="muted">This character isn’t mythic. Tick Mythic in the Classes step to turn it on.</p>;
  }
  const tier = mythicTier(mythic);
  const paths = options.mythic || [];
  const path = paths.find((p) => p.key === mythic.path);
  const set = (changes) => update({ choices: { ...build.choices, mythic: { ...mythic, ...changes } } });
  // A new path means new features and abilities, so the old picks go.
  const choosePath = (key) => set({ path: key, feature: '', abilities: [] });

  return (
    <div className="form mythic-step">
      <p className="muted">
        Tier {tier}. Each tier gives bonus HP from your path, one path ability, and more mythic power. Mythic feats are extra
        feat slots in the Feats step.
      </p>

      <fieldset>
        <legend>Mythic path</legend>
        <div className="choice-grid">
          {paths.map((p) => (
            <label key={p.key} className={`choice ${mythic.path === p.key ? 'chosen' : ''}`}>
              <input type="radio" name="mythic-path" checked={mythic.path === p.key} onChange={() => choosePath(p.key)} />
              <span className="choice-name">{p.name}</span>
              <small>{p.about} {p.hp} HP per tier.</small>
            </label>
          ))}
        </div>
      </fieldset>

      {path && tier > 0 && (
        <>
          <fieldset>
            <legend>{path.featureName} <span className="muted small">(1st tier, pick one)</span></legend>
            <div className="mythic-options">
              {path.features.map((f) => (
                <label key={f.id} className={`choice ${mythic.feature === f.id ? 'chosen' : ''}`}>
                  <input type="radio" name="mythic-feature" checked={mythic.feature === f.id} onChange={() => set({ feature: f.id })} />
                  <span className="choice-name">{f.name}</span>
                  <small>{f.text}</small>
                </label>
              ))}
            </div>
          </fieldset>

          {boostCount(tier) > 0 && (
            <fieldset>
              <legend>Ability score increases <span className="muted small">(+2 at every even tier)</span></legend>
              <div className="boost-picks">
                {Array.from({ length: boostCount(tier) }, (_, i) => (
                  <label key={i} className="inline-label">
                    Tier {(i + 1) * 2}
                    <select
                      value={mythic.boosts[i] || ''}
                      onChange={(e) => {
                        const boosts = [...mythic.boosts];
                        boosts[i] = e.target.value;
                        set({ boosts: boosts.slice(0, boostCount(tier)) });
                      }}
                    >
                      <option value="">Choose…</option>
                      {ABILITIES.map((ab) => (
                        <option key={ab} value={ab}>{ABILITY_NAMES[ab]}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset>
            <legend>Path abilities <span className="muted small">(one per tier)</span></legend>
            <ol className="path-picks">
              {Array.from({ length: tier }, (_, i) => (
                <PathAbilityPick key={i} slot={i} path={path} mythic={mythic} onPick={(id) => {
                  // One spot per tier, in tier order. Spots not picked yet are empty.
                  const abilities = Array.from({ length: Math.max(mythic.abilities.length, i + 1) }, (_, j) => mythic.abilities[j] || '');
                  abilities[i] = id;
                  // A new ability in this spot drops the old one's pick.
                  const { [i]: _old, ...picks } = mythic.picks || {};
                  set({ abilities, picks });
                }} onPickChoice={(v) => set({ picks: { ...(mythic.picks || {}), [i]: v } })} />
              ))}
            </ol>
          </fieldset>
          {tier >= MAX_TIER && (
            <p className="muted">At 10th tier you also gain your path’s capstone automatically.</p>
          )}
        </>
      )}
    </div>
  );
}

/** One path ability pick, from the lists this tier can use: the path's own and the universal ones. */
function PathAbilityPick({ slot, path, mythic, onPick, onPickChoice }) {
  const tierHere = slot + 1;
  const chosen = mythic.abilities[slot] || '';
  // Each ability once, except the few that can be taken again (Extra Mythic Power, Armor Master, Enhanced Ability…).
  const takenElsewhere = (id) => mythic.abilities.filter((a, j) => a === id && j !== slot).length >= timesAllowed(id);
  // Some abilities ask for a pick, like the ability score Enhanced Ability raises.
  const pick = pathPickFor(chosen);
  const usable = path.abilities.filter((a) => a.tier <= tierHere);
  const groups = [1, 3, 6].flatMap((t) => [
    [`${ORDINAL[t]}-tier ${path.name}`, usable.filter((a) => a.tier === t && !a.universal)],
    [`${ORDINAL[t]}-tier universal`, usable.filter((a) => a.tier === t && a.universal)],
  ]).filter(([, list]) => list.length);
  const info = path.abilities.find((a) => a.id === chosen);

  return (
    <li className="path-pick">
      <label className="inline-label">
        Tier {tierHere}
        <select value={chosen} onChange={(e) => onPick(e.target.value)}>
          <option value="">Choose a path ability…</option>
          {groups.map(([label, list]) => (
            <optgroup key={label} label={label}>
              {list.map((a) => (
                <option key={a.id} value={a.id} disabled={takenElsewhere(a.id)}>{a.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {pick && (
        <label className="inline-label">
          {pick[0]}
          <select value={mythic.picks?.[slot] || ''} onChange={(e) => onPickChoice(e.target.value)} aria-label={`${info?.name || 'Path ability'}: ${pick[0].toLowerCase()}`}>
            <option value="">Choose…</option>
            {pick[1].map((o) => <option key={o} value={o}>{ABILITY_NAMES[o] || o}</option>)}
          </select>
        </label>
      )}
      {info && (
        <p className="small muted">
          {info.text}{' '}
          <Link to={`/rules/entry/${info.id}`} target="_blank">Full rules</Link>
        </p>
      )}
    </li>
  );
}
