import { useState } from 'react';
import EnhancementPick from './EnhancementPick.jsx';
import MaterialSelect from './MaterialSelect.jsx';
import { abilitiesFor, abilityPlus } from '../../../shared/pf1e/specialAbilities.js';

/** Edit for a weapon, armor or shield already on the sheet: its +1 to +5, what it's made of and its special abilities. */
export default function ItemTweak({ item, act, busy }) {
  const [open, setOpen] = useState(false);
  const [enhancement, setEnhancement] = useState(item.enhancement || 0);
  const [material, setMaterial] = useState(item.material || null);
  const [special, setSpecial] = useState(item.special || []);
  if (item.category === 'gear') return null;
  if (!open) {
    return (
      <button type="button" className="button small ghost" disabled={busy}
        onClick={() => { setEnhancement(item.enhancement || 0); setMaterial(item.material || null); setSpecial(item.special || []); setOpen(true); }}>
        Edit
      </button>
    );
  }
  const save = async () => {
    if (await act(`/items/${item.id}`, { method: 'PATCH', body: { enhancement, material, special } })) setOpen(false);
  };
  const plus = abilityPlus(special);
  const toggle = (key, on) => setSpecial(on ? [...special, key] : special.filter((k) => k !== key));
  return (
    <div className="item-tweak" role="group" aria-label={`Edit ${item.name}`}>
      <div className="add-row">
        <EnhancementPick value={enhancement} onChange={setEnhancement} />
        <MaterialSelect category={item.category} value={material} onChange={setMaterial} />
      </div>
      <details className="special-abilities">
        <summary>Special abilities{special.length ? ` (${special.length}, +${plus} in all)` : ''}</summary>
        <p className="muted small">They need at least a +1 enhancement bonus, and the enhancement and abilities can’t add up to more than +10.</p>
        <div className="special-list">
          {abilitiesFor(item.category).map((a) => (
            <label key={a.key} className="check">
              <input type="checkbox" checked={special.includes(a.key)} onChange={(e) => toggle(a.key, e.target.checked)} />
              {' '}{a.name} <span className="muted small">{a.bonus ? `+${a.bonus}` : `${a.price.toLocaleString()} gp`}</span>
            </label>
          ))}
        </div>
      </details>
      <div className="add-row">
        <button type="button" className="button small" disabled={busy} onClick={save}>Save</button>
        <button type="button" className="link-button" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
