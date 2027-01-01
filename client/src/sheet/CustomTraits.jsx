import { useEffect, useState } from 'react';
import { BONUS_STATS, BONUS_TYPES } from '../../../shared/pf1e/homebrew.js';
import { MAX_TRAITS, describeTrait } from '../../../shared/pf1e/customTraits.js';
import { SKILLS } from '../../../shared/pf1e/skillNames.js';
import { ActionNote } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';

const blank = () => ({ name: '', note: '', bonuses: [], classSkills: [], bonusFeats: 0 });
const OPEN = 'grimoire:add-trait';

/** Opens a new custom trait on the sheet and scrolls to it, from a link in Skills or Feats. */
export const openCustomTrait = () => window.dispatchEvent(new Event(OPEN));

/** A link that opens a new custom trait, for the owner or the GM. */
export function AddTraitLink({ children }) {
  return <button type="button" className="link-button" onClick={openCustomTrait}>{children}</button>;
}

/**
 * Traits added by hand, by the player or the campaign's GM: a campaign trait, a boon from the story, a house rule.
 * Their bonuses, class skills and bonus feats are already counted in the numbers above.
 */
export default function CustomTraits({ ch, onCharacter }) {
  const traits = ch.customTraits || [];
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const [editing, setEditing] = useState(null);
  // A link elsewhere on the sheet adds a trait to the list (or starts one) and brings the form into view.
  useEffect(() => {
    const open = () => {
      setEditing((now) => now || [...structuredClone(ch.customTraits || []), blank()]);
      requestAnimationFrame(() => document.getElementById('custom-traits')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    };
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, [ch.customTraits]);
  if (!traits.length && !ch.canEdit) return null;

  const save = async () => {
    // A trait left completely blank is dropped instead of refused for having no name.
    const filled = editing.filter((t) => t.name.trim() || t.note.trim() || t.bonuses.length || t.classSkills.length || Number(t.bonusFeats));
    const sent = filled.map((t) => ({ ...t, bonuses: t.bonuses.map((b) => ({ ...b, value: Number(b.value) })), bonusFeats: Number(t.bonusFeats) || 0 }));
    if (await act('/traits', { method: 'PUT', body: { traits: sent } })) setEditing(null);
  };

  return (
    <section className="custom-traits" id="custom-traits">
      <h2>Custom traits <span className="muted small">(already in your numbers)</span></h2>
      {!editing && (
        <>
          {traits.length > 0 ? (
            <ul className="effect-list">
              {traits.map((t, i) => (
                <li key={i}>
                  <strong>{t.name}</strong> <span className="small">{describeTrait(t)}</span>
                  {t.note && <span className="muted small"> · {t.note}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="muted small">None yet. Add a campaign trait, a boon from the story or a house rule from your GM: bonuses, extra class skills or bonus feats.</p>}
          {ch.canEdit && (
            <button type="button" className="button ghost small" onClick={() => setEditing(traits.length ? structuredClone(traits) : [blank()])}>
              {traits.length ? 'Change traits' : 'Add a trait'}
            </button>
          )}
        </>
      )}
      {editing && <TraitsForm traits={editing} onChange={setEditing} onSave={save} onCancel={() => setEditing(null)} busy={busy} />}
      <ActionNote note={note} />
    </section>
  );
}

/** Each trait's name, note, bonuses, class skills and bonus feats. */
function TraitsForm({ traits, onChange, onSave, onCancel, busy }) {
  const setTrait = (i, changes) => onChange(traits.map((t, n) => (n === i ? { ...t, ...changes } : t)));
  const setBonus = (i, j, changes) => setTrait(i, { bonuses: traits[i].bonuses.map((b, n) => (n === j ? { ...b, ...changes } : b)) });
  return (
    <div className="form trait-form">
      {traits.map((t, i) => (
        <fieldset key={i} className="trait-edit">
          <legend>Trait {i + 1}</legend>
          {/* A new trait starts with the cursor in its name. */}
          <label>Name<input value={t.name} maxLength={60} onChange={(e) => setTrait(i, { name: e.target.value })} placeholder="Like Born of Two Worlds"
            autoFocus={!t.name} /></label>
          <label>Note (optional)<input value={t.note} maxLength={300} onChange={(e) => setTrait(i, { note: e.target.value })} placeholder="Where it came from, or anything situational" /></label>
          <div className="item-bonuses">
            {t.bonuses.map((b, j) => (
              <div className="item-form-row" key={j}>
                <select aria-label="Bonus to" value={b.stat} onChange={(e) => setBonus(i, j, { stat: e.target.value })}>
                  {Object.entries(BONUS_STATS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <select aria-label="Bonus type" value={b.type} onChange={(e) => setBonus(i, j, { type: e.target.value })}>
                  {BONUS_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
                <input aria-label="Amount" type="number" className="count" value={b.value} onChange={(e) => setBonus(i, j, { value: e.target.value })} />
                <button type="button" className="chip-x" aria-label="Remove this bonus" onClick={() => setTrait(i, { bonuses: t.bonuses.filter((_, n) => n !== j) })}>×</button>
              </div>
            ))}
            {t.bonuses.length < 8 && (
              <button type="button" className="link-button" onClick={() => setTrait(i, { bonuses: [...t.bonuses, { stat: 'will', type: 'untyped', value: '2' }] })}>Add a bonus</button>
            )}
          </div>
          <div className="item-form-row">
            <label>Class skill
              <select value="" onChange={(e) => e.target.value && setTrait(i, { classSkills: [...t.classSkills, e.target.value] })} disabled={t.classSkills.length >= 6}>
                <option value="">Add a class skill…</option>
                {SKILLS.filter((s) => !t.classSkills.includes(s)).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="short">Bonus feats<input type="number" min="0" max="5" className="count" value={t.bonusFeats} onChange={(e) => setTrait(i, { bonusFeats: e.target.value })} /></label>
          </div>
          {t.classSkills.length > 0 && (
            <p className="small">
              {t.classSkills.map((s) => (
                <span key={s} className="chip">{s}{' '}
                  <button type="button" className="chip-x" aria-label={`Remove ${s}`} onClick={() => setTrait(i, { classSkills: t.classSkills.filter((x) => x !== s) })}>×</button>
                </span>
              ))}
            </p>
          )}
          <button type="button" className="link-button" onClick={() => onChange(traits.filter((_, n) => n !== i))}>Remove this trait</button>
        </fieldset>
      ))}
      {traits.length < MAX_TRAITS && <button type="button" className="link-button" onClick={() => onChange([...traits, blank()])}>Add another trait</button>}
      <p className="muted small">Bonuses of the same type don’t stack, just like items and spells. Bonus feats make room for more feats under Change build.</p>
      <div className="add-row">
        <button type="button" className="button small" disabled={busy} onClick={onSave}>Save traits</button>
        <button type="button" className="button ghost small" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
