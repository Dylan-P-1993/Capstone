import { Link } from 'react-router-dom';
import { classChoices, fitsSlot, withFeatPicks } from '../../../shared/pf1e/classOptions.js';

const ordinal = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
// Options read from a heading in a class's page have ids like "pf1e:crb:classes/sorcerer#draconic": the page is the entry.
const entryOf = (id) => id.split('#')[0];

/**
 * A class's choices in the creator or on the Level up page: a bloodline, an order, domains, rage powers, hexes. One
 * pick per slot, each at the class level it comes at. fresh marks the slots the new level gives.
 */
export default function ClassChoices({ cls, levels, build, update, fresh = null, loading = false }) {
  if (loading && !cls.optionGroups) return <p className="muted small">Reading {cls.name.toLowerCase()} choices…</p>;
  // Feats like Extra Hex add picks, so the class is looked at alongside the build's other classes and feats.
  const others = (build.classes || []).filter((k) => k.id !== cls.id);
  const [me] = withFeatPicks([{ ...cls, levels }, ...others], build.feats || []);
  const groups = classChoices(me, build.choices);
  if (!groups.length) return null;
  const mine = build.choices.classOptions?.[cls.id] || {};
  const setPick = (group, i, id) => {
    const list = [...(mine[group.key] || [])];
    list[i] = id;
    const next = { ...mine, [group.key]: list.slice(0, group.slots.length) };
    // A new mystery means new revelations, so the old ones are cleared.
    for (const g of cls.optionGroups || []) if (g.key === group.key && g.sub) delete next[g.sub.key];
    update({ choices: { ...build.choices, classOptions: { ...(build.choices.classOptions || {}), [cls.id]: next } } });
  };

  return (
    <div className="class-choices">
      {groups.map((g) => (
        <fieldset key={g.key} className="class-choice">
          <legend>{g.label}{g.of && <span className="muted small"> ({g.of})</span>}</legend>
          {g.slots.map((slot, i) => {
            const id = mine[g.key]?.[i] || '';
            const picked = g.options.find((o) => o.id === id);
            const taken = new Set((mine[g.key] || []).filter((x, j) => x && j !== i));
            // A feat's pick can be capped, like Extra Amplification's, which can't be a major amplification.
            const open = g.options.filter((o) => (!o.minLevel || o.minLevel <= levels) && fitsSlot(o, slot));
            return (
              <div key={i} className={`choice-slot ${fresh === slot.level ? 'fresh' : ''}`}>
                <label className="inline-label">
                  {slot.feat || (g.slots.length > 1 || slot.level > 1 ? `${ordinal(slot.level)} level` : 'Pick')}
                  <select value={id} onChange={(e) => setPick(g, i, e.target.value)} aria-label={`${cls.name} ${g.label.toLowerCase()} ${i + 1}`}>
                    <option value="">{g.follows && i > 0 ? 'Same as above' : g.optional ? 'None' : 'Choose…'}</option>
                    {open.map((o) => (
                      <option key={o.id} value={o.id} disabled={!g.repeat && taken.has(o.id)}>
                        {o.name}{o.minLevel ? ` (level ${o.minLevel}+)` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {fresh === slot.level && !id && <span className="muted small"> new at this level</span>}
                {picked && !g.repeat && <Picked option={picked} path={g.path} levels={levels} />}
              </div>
            );
          })}
        </fieldset>
      ))}
    </div>
  );
}

/** What a picked option is, and for a bloodline or order, what it gives at each level. */
function Picked({ option, path, levels }) {
  return (
    <div className="picked-option small">
      {option.summary && <p>{option.summary.length >= 270 ? `${option.summary.replace(/\s+\S*$/, '')}…` : option.summary}</p>}
      {path && option.features.length > 0 && (
        <ul className="archetype-features">
          {option.features.map((f, i) => (
            <li key={`${i}-${f.name}`} className={f.level > levels ? 'muted' : ''}>
              <strong>{f.name}</strong>{f.level > 1 ? ` (${ordinal(f.level)})` : ''}
            </li>
          ))}
        </ul>
      )}
      <Link to={`/rules/entry/${entryOf(option.id)}`} target="_blank">Read the {option.name} rules</Link>
    </div>
  );
}
