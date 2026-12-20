import { useState } from 'react';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { SPELL_EFFECTS } from '../../../shared/pf1e/magic.js';
import { describeItem, usableOf } from '../../../shared/pf1e/homebrew.js';
import { copperToGold, formatCoins, goldToCopper } from '../../../shared/money.js';
import ItemPicker from '../items/ItemPicker.jsx';
import AddItems from './AddItems.jsx';
import ItemTweak from '../items/ItemTweak.jsx';
import { SLOTLESS, spotLabel, spotsFor } from '../../../shared/pf1e/slots.js';
import { ActionNote, TargetChooser } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';
import { ruleProps } from '../rules/ruleRef.js';
import { materialName } from '../../../shared/pf1e/materials.js';

const ORDER = { weapon: 0, armor: 1, shield: 2, gear: 3 };
const byKind = (a, b) => ORDER[a.category] - ORDER[b.category] || a.name.localeCompare(b.name);
/** True if an item is worn or ready, so it shows in the Gear section instead of the pack. */
export const isWorn = (i) => Boolean(i.wornAt) || (i.equipped && (i.category !== 'gear' || i.bonuses?.length > 0));
/** Plain gear like rope: carried, never worn. */
const plainGear = (i) => i.category === 'gear' && !i.slot && !i.bonuses?.length;

/**
 * Everything the character carries but isn't wearing: money, the pack and anything not identified yet.
 * Worn gear is in the Gear section. Usable items have a button that uses them; the player and the GM can both add items,
 * and the GM can also give homebrew and mystery items and identify things.
 */
export default function Inventory({ ch, party, onCharacter }) {
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const items = ch.items.filter((i) => !isWorn(i)).sort(byKind);
  const gm = ch.viewerRole === 'gm';
  return (
    <section className="inventory" id="gear" aria-labelledby="gear-heading">
      <h2 id="gear-heading">Inventory</h2>
      <Purse ch={ch} onCharacter={onCharacter} />
      <ActionNote note={note} />
      {items.length ? (
        <ul className="item-list">
          {items.map((i) => <ItemLine key={i.id} item={i} ch={ch} party={party} act={act} busy={busy} />)}
        </ul>
      ) : (
        <p className="muted">Nothing in the pack.</p>
      )}
      {ch.unidentified?.length > 0 && (
        <>
          <h3 className="small-heading">Not identified yet</h3>
          <ul className="item-list">
            {ch.unidentified.map((i) => <MysteryLine key={i.id} item={i} ch={ch} gm={gm} act={act} busy={busy} />)}
          </ul>
        </>
      )}
      {ch.canEdit && <AddItems act={act} busy={busy} gm={gm} />}
      {gm && (ch.campaignId || ch.npcOf) && <GiveLoot ch={ch} act={act} busy={busy} />}
    </section>
  );
}

/** The character's money, which the owner and the GM can change. Shops take from it. */
function Purse({ ch, onCharacter }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    const cp = goldToCopper(value);
    if (cp === null) {
      setError('Type gold pieces, like 12 or 12.5.');
      return;
    }
    try {
      const { purseCp } = await api(`/characters/${ch.id}/purse`, { method: 'PATCH', body: { purseCp: cp } });
      onCharacter({ ...ch, purseCp });
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className="purse">
      <span className="purse-label">Money</span>
      {editing ? (
        <form className="add-row" onSubmit={save}>
          <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" aria-label="Gold pieces" autoFocus className="count wide" />
          <span className="muted small">gp</span>
          <button type="submit" className="button small">Save</button>
          <button type="button" className="link-button" onClick={() => setEditing(false)}>Cancel</button>
        </form>
      ) : (
        <>
          <strong className="purse-total">{formatCoins(ch.purseCp ?? 0)}</strong>
          {ch.canEdit && (
            <button type="button" className="link-button" onClick={() => { setValue(copperToGold(ch.purseCp ?? 0)); setEditing(true); }}>
              Change
            </button>
          )}
        </>
      )}
      {error && <span className="error-note small" role="alert">{error}</span>}
    </div>
  );
}

function ItemLine({ item, ch, party, act, busy }) {
  const [choosing, setChoosing] = useState(false);
  const [open, setOpen] = useState(false);
  const known = usableOf(item);
  const pile = item.category === 'gear' && !known && !item.bonuses?.length && item.charges == null;
  // Where it could be worn. Plain gear is only carried.
  const spots = plainGear(item) ? [] : spotsFor(item);
  // A potion or wand of a healing or buff spell can go on someone else in the party.
  const others = known?.spell && !SPELL_EFFECTS[known.spell]?.self ? party.filter((p) => p.id !== ch.id) : [];
  const empty = item.charges != null && item.charges <= 0;
  // The charges left already show next to the name.
  const summary = describeItem(item, { charges: false });
  const use = (targetId) => {
    setChoosing(false);
    act(`/items/${item.id}/use`, { body: targetId ? { targetId } : {} });
  };
  const setQuantity = (quantity) => act(`/items/${item.id}`, { method: 'PATCH', body: { quantity } });
  return (
    <li className="item-line">
      <div className="item-main">
        <span className="item-name" {...ruleProps(item.entryId ? { id: item.entryId } : { kind: 'spell', name: known?.spell?.replace(/-/g, ' ') })}>{materialName(item)}</span>
        {item.quantity > 1 && <span className="item-count"> ×{item.quantity}</span>}
        {item.charges != null && <span className="muted small"> · {empty ? 'empty' : `${item.charges} charge${item.charges === 1 ? '' : 's'}`}</span>}
        {summary && <div className="muted small">{summary}</div>}
        {item.description && (
          <button type="button" className="link-button small" onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? 'Hide description' : 'Description'}
          </button>
        )}
        {open && <p className="item-description">{item.description}</p>}
      </div>
      {ch.canEdit && (
        <div className="item-actions">
          {pile && (
            <span className="prepare">
              <button type="button" className="step" aria-label={`One fewer ${item.name}`} disabled={busy || item.quantity <= 1} onClick={() => setQuantity(item.quantity - 1)}>−</button>
              <button type="button" className="step" aria-label={`One more ${item.name}`} disabled={busy || item.quantity >= 9999} onClick={() => setQuantity(item.quantity + 1)}>+</button>
            </span>
          )}
          {spots.length === 1 && (
            <button type="button" className="button small ghost" disabled={busy}
              onClick={() => act(`/items/${item.id}/equip`, { body: { equipped: true, at: spots[0] } })}>
              {item.category === 'weapon' ? 'Wield' : 'Equip'}
            </button>
          )}
          {spots.length > 1 && (
            <select className="equip-select" value="" disabled={busy} aria-label={`Equip ${item.name} on`}
              onChange={(e) => e.target.value && act(`/items/${item.id}/equip`, { body: { equipped: true, at: e.target.value } })}>
              <option value="">{item.category === 'weapon' ? 'Wield in…' : 'Equip on…'}</option>
              {[...new Set(spots)].map((s) => <option key={s} value={s}>{s === SLOTLESS ? 'Slotless' : spotLabel(s)}</option>)}
            </select>
          )}
          <ItemTweak item={item} act={act} busy={busy} />
          {known && (
            <button type="button" className="button small" disabled={busy || empty} onClick={() => (others.length ? setChoosing(true) : use(null))}>
              {known.verb}
            </button>
          )}
          <button type="button" className="chip-x" aria-label={`Remove ${item.name}`} disabled={busy}
            onClick={() => (pile || window.confirm(`Remove ${item.name} from the sheet?`)) && act(`/items/${item.id}`, { method: 'DELETE' })}>
            ×
          </button>
        </div>
      )}
      {choosing && <TargetChooser self={ch.name} others={others} disabled={busy} onPick={use} onCancel={() => setChoosing(false)} />}
    </li>
  );
}

/** An item nobody has identified. Players see only its mystery name; the GM sees what it is and can identify it. */
function MysteryLine({ item, ch, gm, act, busy }) {
  const usable = gm ? Boolean(usableOf(item)) : item.usable;
  const shownAs = gm ? item.unknownName || 'Unidentified item' : item.name;
  return (
    <li className="item-line mystery">
      <div className="item-main">
        <span className="item-name">{item.name}</span>
        {item.quantity > 1 && <span className="item-count"> ×{item.quantity}</span>}
        {gm ? (
          <div className="muted small">Players see “{shownAs}”. {describeItem(item)}</div>
        ) : (
          <div className="muted small">Nobody knows what this is yet.{usable ? ' Using it will tell you, for better or worse.' : ''}</div>
        )}
      </div>
      <div className="item-actions">
        {gm && <button type="button" className="button small" disabled={busy} onClick={() => act(`/items/${item.id}/identify`)}>Identify</button>}
        {ch.canEdit && usable && !gm && (
          <button type="button" className="button small ghost" disabled={busy}
            onClick={() => window.confirm(`Use ${shownAs} without knowing what it is?`) && act(`/items/${item.id}/use`, { body: {} })}>
            Try it
          </button>
        )}
        {ch.canEdit && (
          <button type="button" className="chip-x" aria-label={`Remove ${item.name}`} disabled={busy}
            onClick={() => window.confirm(`Throw away ${shownAs}?`) && act(`/items/${item.id}`, { method: 'DELETE' })}>
            ×
          </button>
        )}
      </div>
    </li>
  );
}

/** The GM hands out loot: from the campaign's library, the core lists, or a new item made on the spot. */
function GiveLoot({ ch, act, busy }) {
  const campaignId = ch.campaignId ?? ch.npcOf;
  const library = useApi(`/campaigns/${campaignId}/items`);
  const [quantity, setQuantity] = useState('1');
  const [mystery, setMystery] = useState(false);
  const give = async (source) => {
    const count = Number.parseInt(quantity, 10) || 1;
    const done = await act('/loot', { body: { ...source, quantity: count, identified: !mystery } });
    if (done) {
      setQuantity('1');
      setMystery(false);
    }
    return done;
  };
  return (
    <div className="give-loot">
      <h3 className="small-heading">Give from your item library <span className="muted small">(only you see this)</span></h3>
      <ItemPicker campaignId={campaignId} library={library.data?.items || []} onLibraryChange={library.reload}
        onSubmit={give} submitLabel="Give" busy={busy}>
        <input type="number" min="1" max="999" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-label="How many" className="count" />
        <label className="check small"><input type="checkbox" checked={mystery} onChange={(e) => setMystery(e.target.checked)} /> Unidentified</label>
      </ItemPicker>
    </div>
  );
}
