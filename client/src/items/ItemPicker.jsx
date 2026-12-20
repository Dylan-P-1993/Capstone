import { useState } from 'react';
import { api } from '../api.js';
import ItemForm from './ItemForm.jsx';
import { USABLE_GROUPS } from '../../../shared/pf1e/items.js';
import { GEAR_GROUPS } from '../../../shared/pf1e/equipment.js';
import { MAGIC_GROUPS } from '../../../shared/pf1e/magicItems.js';
import { formatCoins } from '../../../shared/money.js';
import { findEquipment } from '../../../shared/pf1e/equipment.js';
import MaterialSelect from './MaterialSelect.jsx';
import EnhancementPick from './EnhancementPick.jsx';

/** Which item a choice in the list means, in the shape the server wants. */
function sourceOf(value) {
  const [kind, id] = value.split(':');
  if (kind === 'lib') return { homebrewId: Number(id) };
  if (kind === 'use') return { useId: id };
  if (kind === 'eq') return { equipmentKey: value.slice(3) };
  if (kind === 'magic') return { magicKey: id };
  return null;
}

/**
 * Picks an item to give or to sell: one from the campaign's library, a core potion, wand, weapon or armor,
 * or a new one made on the spot (and saved to the library if the GM likes). children are extra fields, like how many.
 * onSubmit gets the chosen item, like { homebrewId } or { item }, and returns true once it's done.
 */
export default function ItemPicker({ campaignId, library, onLibraryChange, onSubmit, submitLabel, busy, children }) {
  const [pick, setPick] = useState('');
  const [material, setMaterial] = useState(null);
  const [enhancement, setEnhancement] = useState(0);
  // Core weapons and armor can be made of a special material, like adamantine.
  const core = pick.startsWith('eq:') ? findEquipment(pick.slice(3)) : null;
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState(null);

  const send = async (source) => {
    setError(null);
    if (await onSubmit(source)) setPick('');
  };

  /** A new item: saved to the library first if ticked, so it can be handed out again later. */
  const sendNew = async (item) => {
    if (!keep) return send({ item });
    try {
      const { item: saved } = await api(`/campaigns/${campaignId}/items`, { method: 'POST', body: { item } });
      onLibraryChange?.();
      return send({ homebrewId: saved.id });
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="item-picker">
      <div className="add-row">
        <select value={pick} onChange={(e) => { setPick(e.target.value); setMaterial(null); setEnhancement(0); }} aria-label="Which item">
          <option value="">Pick an item…</option>
          <option value="new">Make a new item…</option>
          {library.length > 0 && (
            <optgroup label="Your items">
              {library.map((i) => <option key={i.id} value={`lib:${i.id}`}>{i.name} ({formatCoins(i.priceCp)})</option>)}
            </optgroup>
          )}
          {USABLE_GROUPS.map((g) => (
            <optgroup key={g.group} label={g.group}>
              {g.items.map((i) => <option key={i.id} value={`use:${i.id}`}>{i.name} ({i.price.toLocaleString('en-US')} gp)</option>)}
            </optgroup>
          ))}
          {MAGIC_GROUPS.map(([group, items]) => (
            <optgroup key={group} label={`Magic items: ${group.toLowerCase()}`}>
              {items.map((i) => <option key={i.key} value={`magic:${i.key}`}>{i.name} ({i.price.toLocaleString('en-US')} gp)</option>)}
            </optgroup>
          ))}
          {[...GEAR_GROUPS.armor, ...GEAR_GROUPS.shield, ...GEAR_GROUPS.weapon].map(([label, list]) => (
            <optgroup key={label} label={label}>
              {list.map((e) => <option key={e.key} value={`eq:${e.key}`}>{e.name}</option>)}
            </optgroup>
          ))}
        </select>
        {core && <EnhancementPick value={enhancement} onChange={setEnhancement} />}
        {core && <MaterialSelect category={core.category} value={material} onChange={setMaterial} />}
        {children}
        {pick && pick !== 'new' && (
          <button type="button" className="button small" disabled={busy} onClick={() => send({ ...sourceOf(pick), ...(core && material && { material }), ...(core && enhancement && { enhancement }) })}>{submitLabel}</button>
        )}
      </div>
      {pick === 'new' && (
        <div className="item-picker-new">
          <label className="check">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Also save it to the item library
          </label>
          <ItemForm onSave={sendNew} onCancel={() => setPick('')} busy={busy} saveLabel={submitLabel} />
        </div>
      )}
      {error && <p className="error-note" role="alert">{error.message}</p>}
    </div>
  );
}
