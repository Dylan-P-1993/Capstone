import { useState } from 'react';
import { USABLE_GROUPS, USABLE_ITEMS, whatItDoes } from '../../../shared/pf1e/items.js';
import { SPELL_EFFECTS } from '../../../shared/pf1e/magic.js';
import { ActionNote, TargetChooser } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';

const byName = (a, b) => a.name.localeCompare(b.name);

/**
 * Everything the character carries except weapons (those are under Attacks).
 * Potions, wands and alchemical items have a button that uses them and applies what they do.
 */
export default function Inventory({ ch, party, onCharacter }) {
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const items = ch.items.filter((i) => i.category !== 'weapon').sort(byName);
  return (
    <section className="inventory" id="gear" aria-labelledby="gear-heading">
      <h2 id="gear-heading">Gear</h2>
      <ActionNote note={note} />
      {items.length ? (
        <ul className="item-list">
          {items.map((i) => (
            <ItemLine key={i.id} item={i} ch={ch} party={party} act={act} busy={busy} />
          ))}
        </ul>
      ) : (
        <p className="muted">No armor or other gear yet.</p>
      )}
      {ch.canEdit && <AddItem act={act} busy={busy} />}
    </section>
  );
}

function ItemLine({ item, ch, party, act, busy }) {
  const [choosing, setChoosing] = useState(false);
  const known = item.useId ? USABLE_ITEMS[item.useId] : null;
  const isGear = item.category === 'gear';
  // A potion or wand of a healing or buff spell can go on someone else in the party.
  const others = known?.spell && !SPELL_EFFECTS[known.spell]?.self ? party.filter((p) => p.id !== ch.id) : [];
  const empty = item.charges != null && item.charges <= 0;
  const use = (targetId) => {
    setChoosing(false);
    act(`/items/${item.id}/use`, { body: targetId ? { targetId } : {} });
  };
  const setQuantity = (quantity) => act(`/items/${item.id}`, { method: 'PATCH', body: { quantity } });
  return (
    <li className="item-line">
      <div className="item-main">
        <span className="item-name">{item.name}</span>
        {item.quantity > 1 && <span className="item-count"> ×{item.quantity}</span>}
        {item.charges != null && <span className="muted small"> · {empty ? 'empty' : `${item.charges} charge${item.charges === 1 ? '' : 's'}`}</span>}
        {!isGear && <span className="muted small"> · {item.equipped ? 'worn' : 'carried'}</span>}
        {known && <div className="muted small">{whatItDoes(item.useId)}</div>}
      </div>
      {ch.canEdit && isGear && (
        <div className="item-actions">
          {!known && (
            <span className="prepare">
              <button type="button" className="step" aria-label={`One fewer ${item.name}`} disabled={busy || item.quantity <= 1} onClick={() => setQuantity(item.quantity - 1)}>
                −
              </button>
              <button type="button" className="step" aria-label={`One more ${item.name}`} disabled={busy || item.quantity >= 9999} onClick={() => setQuantity(item.quantity + 1)}>
                +
              </button>
            </span>
          )}
          {known && (
            <button
              type="button"
              className="button small"
              disabled={busy || empty}
              onClick={() => (others.length ? setChoosing(true) : use(null))}
            >
              {known.verb}
            </button>
          )}
          <button type="button" className="chip-x" aria-label={`Remove ${item.name}`} disabled={busy} onClick={() => act(`/items/${item.id}`, { method: 'DELETE' })}>
            ×
          </button>
        </div>
      )}
      {choosing && <TargetChooser self={ch.name} others={others} disabled={busy} onPick={use} onCancel={() => setChoosing(false)} />}
    </li>
  );
}

/** Adds a potion, wand or alchemical item from the list, or any other gear by name. */
function AddItem({ act, busy }) {
  const [pick, setPick] = useState('');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const custom = pick === 'custom';
  const count = Number.parseInt(quantity, 10);
  const ready = (custom ? name.trim() : pick) && count >= 1 && count <= 999;
  const add = async (e) => {
    e.preventDefault();
    if (!ready) return;
    const body = custom ? { name: name.trim(), quantity: count } : { useId: pick, quantity: count };
    if (await act('/items', { body })) {
      setPick('');
      setName('');
      setQuantity('1');
    }
  };
  return (
    <form className="add-row add-item" onSubmit={add}>
      <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Item to add">
        <option value="">Add an item…</option>
        {USABLE_GROUPS.map((g) => (
          <optgroup key={g.group} label={g.group}>
            {g.items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.price.toLocaleString('en-US')} gp)
              </option>
            ))}
          </optgroup>
        ))}
        <option value="custom">Something else…</option>
      </select>
      {custom && (
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Like Arrows or Rations" aria-label="Item name" maxLength={100} />
      )}
      {pick && !USABLE_ITEMS[pick]?.charges && (
        <input type="number" min="1" max="999" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-label="How many" className="count" />
      )}
      <button type="submit" className="button small" disabled={busy || !ready}>
        Add
      </button>
    </form>
  );
}
