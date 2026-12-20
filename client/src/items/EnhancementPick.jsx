/** A weapon's, armor's or shield's enhancement bonus: none, or +1 to +5. */
export default function EnhancementPick({ value, onChange, label = 'Enhancement' }) {
  return (
    <label className="inline-label">
      {label}
      <select value={value || 0} onChange={(e) => onChange(Number(e.target.value))}>
        {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n ? `+${n}` : 'None'}</option>)}
      </select>
    </label>
  );
}
