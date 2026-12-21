import { useMemo, useState } from 'react';
import { ACTIVATION_FOR_VERB, ACTIVATIONS, DURATIONS, SPELL_COMPONENTS, SPELL_LEVELS, lowestCasterLevel, priceItem } from '../../../shared/pf1e/itemPricing.js';

const gpText = (n) => `${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })} gp`;

/**
 * The Core Rulebook's price for the item in the form (Table: Estimating Magic Item Gold Piece Values), and what making
 * it takes. item is the form's item; onUse puts the price in the form.
 */
export default function PriceByRules({ item, onUse }) {
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState({ basePrice: '', specialBonus: '0', slotless: false, oddSlot: false, perDay: '', duration: 'none', extraGp: '', activation: '' });
  const set = (changes) => setExtra((x) => ({ ...x, ...changes }));
  const use = item.customUse;
  const spellLevel = use?.spell ? SPELL_LEVELS[use.spell] : null;
  const activation = extra.activation || ACTIVATION_FOR_VERB[use?.verb] || 'command';
  const result = useMemo(() => priceItem({
    category: item.category,
    basePrice: Number(extra.basePrice) || 0,
    enhancement: Number(item.enhancement) || 0,
    specialBonus: Number(extra.specialBonus) || 0,
    bonuses: item.bonuses || [],
    spells: use?.spell && spellLevel != null ? [{
      name: use.spell.replace(/-/g, ' '), level: spellLevel, cl: Number(use.cl) || lowestCasterLevel(spellLevel), activation,
      perDay: Number(extra.perDay) || null, duration: extra.duration, charges: activation === 'wand' ? Number(item.charges) || 50 : null,
      componentGp: SPELL_COMPONENTS[use.spell] || 0,
    }] : [],
    slot: item.slot, slotless: extra.slotless, oddSlot: extra.oddSlot, extraGp: Number(extra.extraGp) || 0,
  }), [item, extra, use, spellLevel, activation]);

  if (!open) {
    return (
      <p className="small">
        <button type="button" className="link-button" onClick={() => setOpen(true)}>Price it by the rules</button>
        <span className="muted"> (the Core Rulebook’s magic item prices, and what making it takes)</span>
      </p>
    );
  }
  const armsOrArmor = ['weapon', 'armor', 'shield'].includes(item.category);
  return (
    <fieldset className="price-by-rules">
      <legend>Price by the rules</legend>
      <div className="item-form-row">
        {armsOrArmor && <label className="short">The plain item (gp)<input inputMode="decimal" value={extra.basePrice} onChange={(e) => set({ basePrice: e.target.value })} placeholder="like 15" /></label>}
        {armsOrArmor && <label className="short">Special abilities (+N)<input type="number" min="0" max="9" value={extra.specialBonus} onChange={(e) => set({ specialBonus: e.target.value })} /></label>}
        {use?.spell && (
          <label>Priced as
            <select value={activation} onChange={(e) => set({ activation: e.target.value })}>
              {Object.entries(ACTIVATIONS).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}
            </select>
          </label>
        )}
        {use?.spell && (activation === 'command' || activation === 'use') && (
          <label className="short">Uses a day<input type="number" min="1" max="10" value={extra.perDay} onChange={(e) => set({ perDay: e.target.value })} placeholder="unlimited" /></label>
        )}
        {use?.spell && activation === 'use' && (
          <label>Continuous, lasting<select value={extra.duration} onChange={(e) => set({ duration: e.target.value })}>{Object.entries(DURATIONS).map(([k, d]) => <option key={k} value={k}>{d.label}</option>)}</select></label>
        )}
      </div>
      {item.category === 'gear' && (
        <div className="item-form-row">
          <label className="check"><input type="checkbox" checked={extra.slotless} onChange={(e) => set({ slotless: e.target.checked, oddSlot: false })} /> Works without a body slot (×2)</label>
          <label className="check"><input type="checkbox" checked={extra.oddSlot} onChange={(e) => set({ oddSlot: e.target.checked, slotless: false })} /> Unusual slot for what it does (×1.5)</label>
          <label className="short">Other costs (gp)<input inputMode="decimal" value={extra.extraGp} onChange={(e) => set({ extraGp: e.target.value })} /></label>
        </div>
      )}
      {result.lines.length ? (
        <table className="table price-lines">
          <tbody>
            {result.lines.map((l) => <tr key={l.label}><td>{l.label}</td><td className="num">{gpText(l.gp)}</td></tr>)}
            <tr className="total"><td>Price</td><td className="num">{gpText(result.price)}</td></tr>
          </tbody>
        </table>
      ) : <p className="muted small">Add a bonus, an enhancement or a spell to price it.</p>}
      {result.price > 0 && (
        <p className="small">
          To make it: {result.feat}, caster level {result.casterLevel}, {gpText(result.cost)} in materials, {result.days} day{result.days === 1 ? '' : 's'} of work,
          and a DC {result.dc} Spellcraft check (+5 for each requirement the crafter doesn’t meet).
        </p>
      )}
      {result.notes.map((n) => <p key={n} className="muted small">{n}</p>)}
      <div className="item-form-row">
        {result.price > 0 && <button type="button" className="button small ghost" onClick={() => onUse(result.price)}>Use {gpText(result.price)} as the price</button>}
        <button type="button" className="link-button" onClick={() => setOpen(false)}>Hide</button>
      </div>
    </fieldset>
  );
}
