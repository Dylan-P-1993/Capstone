import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatCoins } from '../../../shared/money.js';
import { SLOT_KINDS } from '../../../shared/pf1e/slots.js';
import ItemForm from '../items/ItemForm.jsx';
import MaterialSelect from '../items/MaterialSelect.jsx';
import EnhancementPick from '../items/EnhancementPick.jsx';

/** Which item a catalog result means, in the shape the server wants. */
function sourceOf(ref) {
  const [kind, ...rest] = ref.split(':');
  const id = rest.join(':');
  return { eq: { equipmentKey: id }, magic: { magicKey: id }, use: { useId: id }, entry: { entryId: id } }[kind];
}

/**
 * Adds items to a sheet: search every item in the rules (weapons, armor, magic items, potions and the rest),
 * or make one of your own. Both the player and the GM can add; the GM also has their library and mystery items below.
 */
export default function AddItems({ act, busy, gm }) {
  const [mode, setMode] = useState(null);
  return (
    <div className="add-items">
      <div className="add-row">
        <button type="button" className={`button small ${mode === 'search' ? '' : 'ghost'}`} aria-pressed={mode === 'search'}
          onClick={() => setMode(mode === 'search' ? null : 'search')}>Search all items</button>
        <button type="button" className={`button small ${mode === 'custom' ? '' : 'ghost'}`} aria-pressed={mode === 'custom'}
          onClick={() => setMode(mode === 'custom' ? null : 'custom')}>Make your own item</button>
      </div>
      {mode === 'search' && <CatalogSearch act={act} busy={busy} gm={gm} />}
      {mode === 'custom' && (
        <ItemForm busy={busy} saveLabel="Add it" onCancel={() => setMode(null)}
          onSave={async (item) => { if (await act('/loot', { body: { item } })) setMode(null); }} />
      )}
    </div>
  );
}

/** Search box and results. Typing narrows the list; a group on its own lists that group. */
function CatalogSearch({ act, busy, gm }) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [found, setFound] = useState({ items: [], groups: [] });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let live = true;
    // Wait for a pause in typing before asking the server.
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ q, ...(group && { group }) });
        const res = await api(`/rules/item-catalog?${params}`);
        if (live) setFound(q.trim() || group ? res : { items: [], groups: res.groups });
        if (live) setError(null);
      } catch (err) {
        if (live) setError(err);
      } finally {
        if (live) setLoading(false);
      }
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q, group]);

  return (
    <div className="catalog-search">
      <div className="add-row">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Like cloak, katana, potion or rope" aria-label="Search items" autoFocus />
        <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Kind of item">
          <option value="">Every kind</option>
          {found.groups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      {error && <p className="error-note" role="alert">{error.message}</p>}
      {!q.trim() && !group && <p className="muted small">Type a name, or pick a kind to see all of it: weapons, armor, potions, rings, wondrous items and more.</p>}
      {(q.trim() || group) && !loading && !found.items.length && <p className="muted small">No items match.</p>}
      <ul className="catalog-results" aria-busy={loading}>
        {found.items.map((i) => <CatalogResult key={i.ref} item={i} act={act} busy={busy} gm={gm} />)}
      </ul>
      {found.items.length === 60 && <p className="muted small">Showing the first 60. Type more to narrow it down.</p>}
    </div>
  );
}

function CatalogResult({ item, act, busy, gm }) {
  const [quantity, setQuantity] = useState('1');
  const [material, setMaterial] = useState(null);
  const [enhancement, setEnhancement] = useState(0);
  const [mystery, setMystery] = useState(false);
  const core = item.ref.startsWith('eq:');
  const add = async () => {
    const count = Math.min(999, Math.max(1, Number.parseInt(quantity, 10) || 1));
    const body = { ...sourceOf(item.ref), quantity: count, ...(core && material && { material }), ...(core && enhancement && { enhancement }), ...(mystery && { identified: false }) };
    if (await act('/loot', { body })) {
      setQuantity('1');
      setMystery(false);
    }
  };
  const slot = item.slot && item.slot !== 'armor' && item.slot !== 'shield' ? SLOT_KINDS[item.slot]?.replace(/ \(.*\)$/, '') : null;
  return (
    <li className="catalog-result">
      <div>
        <span className="choice-name">{item.name}</span>
        <small className="muted">
          {' · '}{item.group}{slot ? ` · ${slot.toLowerCase()} slot` : ''}{item.priceCp != null ? ` · ${formatCoins(item.priceCp)}` : ''}
        </small>
      </div>
      <div className="add-row">
        {core && <EnhancementPick value={enhancement} onChange={setEnhancement} />}
        {core && <MaterialSelect category={item.category} value={material} onChange={setMaterial} />}
        <input type="number" min="1" max="999" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-label={`How many ${item.name}`} className="count" />
        {gm && <label className="check small"><input type="checkbox" checked={mystery} onChange={(e) => setMystery(e.target.checked)} /> Unidentified</label>}
        <button type="button" className="button small" disabled={busy} onClick={add}>{gm ? 'Give' : 'Add'}</button>
      </div>
    </li>
  );
}
