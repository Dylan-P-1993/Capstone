import { useLayoutEffect, useState } from 'react';
import { api } from '../api.js';

/** "+3", "−2" or "0", with a real minus sign. */
export const withSign = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
const plain = (n) => String(n).replace('-', '−');
/** A number's math as one line, like "10 + 4 + 2 − 1 = 15". */
const equation = ({ parts, total, bonus }) => {
  const shown = bonus ? withSign(total) : plain(total);
  if (!parts.length) return shown;
  const terms = parts.map(([, v], i) => (i === 0 ? plain(v) : v < 0 ? `− ${Math.abs(v)}` : `+ ${v}`));
  return `${terms.join(' ')} = ${shown}`;
};
// Fixing an ability score changes everything worked out from it; anything else changes only itself.
const reach = (key) => (key.startsWith('ability:') ? 'Everything worked out from this score changes with it.' : 'Only this number changes.');

/**
 * The Show math popup: what adds up to a number, line by line. Where the sheet can be changed (fixUrl), Edit sets the
 * number by hand when the app has it wrong: the difference shows as a "Fixed by hand" line, and can be taken away again.
 * The server's answer goes out as a grimoire:fixed event, which the sheet showing it picks up.
 */
export default function MathPopup({ math, fixUrl, x, y, boxRef, firstRef, onClose }) {
  const { title, parts, total, bonus, note, key, fix } = math;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(total));
  const [why, setWhy] = useState(fix?.why || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const canFix = Boolean(key && fixUrl);
  // The form makes the popup taller, so it moves up if it would run off the window.
  useLayoutEffect(() => {
    const el = boxRef.current;
    const r = el?.getBoundingClientRect();
    if (r && r.bottom > window.innerHeight - 8) el.style.top = `${Math.max(8, window.innerHeight - r.height - 8)}px`;
  }, [editing, error, boxRef]);

  const send = async (to, reason) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api(fixUrl, { method: 'PATCH', body: { key, total: to, why: reason } });
      window.dispatchEvent(new CustomEvent('grimoire:fixed', { detail: res }));
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  const save = (e) => {
    e.preventDefault();
    const n = Number.parseInt(value.replace('−', '-'), 10);
    if (Number.isNaN(n)) return setError('Type the number it should be.');
    return send(n, why);
  };

  return (
    <div ref={boxRef} className="rule-menu math-menu" role="dialog" aria-label={`How ${title} is worked out`} style={{ left: x, top: y }}>
      <p className="rule-menu-label">{title}</p>
      <p className="math-equation">{equation(math)}</p>
      <table className="math-lines">
        <tbody>
          {parts.map(([label, v], i) => (
            <tr key={`${label}|${i}`} className={fix && label.startsWith('Fixed by hand') ? 'math-fixed' : undefined}>
              <td className="math-value">{i === 0 && !bonus ? plain(v) : withSign(v)}</td>
              <td>{label}</td>
            </tr>
          ))}
          <tr className="math-total">
            <td className="math-value">{bonus ? withSign(total) : plain(total)}</td>
            <td>Total</td>
          </tr>
        </tbody>
      </table>
      {note && <p className="math-note small">{note}</p>}
      {editing ? (
        <form className="math-fix" onSubmit={save}>
          <label>
            Should be
            <input type="text" inputMode="numeric" ref={firstRef} autoFocus value={value} onChange={(e) => setValue(e.target.value)} className="count" />
          </label>
          <label>
            <span>Why <span className="muted small">(optional)</span></span>
            <input type="text" maxLength={80} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Like: the belt is counted twice" />
          </label>
          <p className="muted small">{reach(key)} The difference shows as a line above.</p>
          {error && <p className="error-note small" role="alert">{error}</p>}
          <div className="add-row">
            <button type="submit" className="button small" disabled={busy}>Save</button>
            <button type="button" className="link-button small" onClick={() => setEditing(false)} disabled={busy}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="add-row">
          {canFix && <button type="button" ref={firstRef} className="button small ghost" onClick={() => setEditing(true)}>Edit</button>}
          {canFix && fix && (
            <button type="button" className="link-button small" disabled={busy} onClick={() => send(total - fix.by, '')}>Take the fix away</button>
          )}
          <button type="button" ref={canFix ? undefined : firstRef} className="link-button small" onClick={onClose}>Close</button>
        </div>
      )}
      {!editing && error && <p className="error-note small" role="alert">{error}</p>}
    </div>
  );
}
