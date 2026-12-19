import { materialsFor } from '../../../shared/pf1e/materials.js';

/** What a weapon, armor or shield is made of: normal, masterwork, adamantine, mithral and so on. */
export default function MaterialSelect({ category, value, onChange, label = 'Material' }) {
  const list = materialsFor(category);
  if (!list.length) return null;
  return (
    <label className="inline-label">
      {label}
      <select value={value || ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Normal</option>
        {list.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
  );
}
