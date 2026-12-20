import { useState } from 'react';
import EnhancementPick from './EnhancementPick.jsx';
import MaterialSelect from './MaterialSelect.jsx';

/** Edit for a weapon, armor or shield already on the sheet: its +1 to +5 and what it's made of. */
export default function ItemTweak({ item, act, busy }) {
  const [open, setOpen] = useState(false);
  const [enhancement, setEnhancement] = useState(item.enhancement || 0);
  const [material, setMaterial] = useState(item.material || null);
  if (item.category === 'gear') return null;
  if (!open) {
    return (
      <button type="button" className="button small ghost" disabled={busy}
        onClick={() => { setEnhancement(item.enhancement || 0); setMaterial(item.material || null); setOpen(true); }}>
        Edit
      </button>
    );
  }
  const save = async () => {
    if (await act(`/items/${item.id}`, { method: 'PATCH', body: { enhancement, material } })) setOpen(false);
  };
  return (
    <div className="item-tweak add-row" role="group" aria-label={`Edit ${item.name}`}>
      <EnhancementPick value={enhancement} onChange={setEnhancement} />
      <MaterialSelect category={item.category} value={material} onChange={setMaterial} />
      <button type="button" className="button small" disabled={busy} onClick={save}>Save</button>
      <button type="button" className="link-button" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}
