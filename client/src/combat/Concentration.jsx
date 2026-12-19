import { useState } from 'react';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { ErrorNote } from '../components/Loading.jsx';
import { SITUATIONS, checkBonus, concentrationDc } from '../../../shared/pf1e/concentration.js';

const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);

/**
 * Rolls a concentration check for a caster in a fight: pick what's happening and the spell's level,
 * and it works out the DC and the caster's bonus (Combat Casting included) and rolls on the server.
 */
export default function Concentration({ combatant, onClose }) {
  const casting = useApi(`/combatants/${combatant.id}/concentration`);
  const [which, setWhich] = useState(0);
  const [situation, setSituation] = useState('defensive');
  const [spellLevel, setSpellLevel] = useState(1);
  const [number, setNumber] = useState('');
  const [rolls, setRolls] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = casting.data?.casting || [];
  const chosen = list[which];
  const needs = SITUATIONS[situation].needs;
  const dc = concentrationDc(situation, spellLevel, needs ? (number === '' ? undefined : Number(number)) : undefined);
  const bonus = chosen ? checkBonus(chosen, situation) : null;

  const roll = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api(`/combatants/${combatant.id}/concentration`, {
        method: 'POST', body: { casting: which, situation, spellLevel, number: needs ? Number(number) : undefined },
      });
      setRolls((r) => [{ ...res, at: Date.now() }, ...r].slice(0, 4));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="concentration" onSubmit={roll} aria-label={`Concentration check for ${combatant.name}`}>
      <div className="edit-row">
        <strong className="conc-title">Concentration</strong>
        {list.length > 1 && (
          <select value={which} onChange={(e) => setWhich(Number(e.target.value))} aria-label="Which spellcasting">
            {list.map((c, i) => <option key={c.label} value={i}>{c.label} (CL {c.cl})</option>)}
          </select>
        )}
        {list.length === 1 && <span className="muted small">{chosen.label}, CL {chosen.cl}</span>}
        <button type="button" className="link-button small conc-close" onClick={onClose}>Close</button>
      </div>
      <ErrorNote error={casting.error} />
      {casting.data && !list.length && <p className="muted small">{combatant.name} has no spellcasting the sheet knows about.</p>}
      {chosen && (
        <>
          <div className="edit-row">
            <label className="inline-label">
              What’s happening
              <select value={situation} onChange={(e) => { setSituation(e.target.value); setNumber(''); }}>
                {Object.entries(SITUATIONS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
              </select>
            </label>
            <label className="inline-label">
              Spell level
              <select value={spellLevel} onChange={(e) => setSpellLevel(Number(e.target.value))}>
                {Array.from({ length: 10 }, (_, n) => <option key={n} value={n}>{n === 0 ? '0 (cantrip)' : n}</option>)}
              </select>
            </label>
            {needs && (
              <label className="inline-label">
                {needs}
                <input type="number" min="0" max="999" inputMode="numeric" className="score-input" value={number}
                  onChange={(e) => setNumber(e.target.value)} required />
              </label>
            )}
          </div>
          <div className="edit-row">
            <span className="conc-odds">
              {dc !== null ? <>DC <strong>{dc}</strong></> : <span className="muted">DC needs {needs?.toLowerCase()}</span>}
              {' · '}bonus <strong>{signed(bonus)}</strong>
              {bonus !== chosen.bonus && <span className="muted small"> (with +4 from Combat Casting)</span>}
              {dc !== null && (
                <span className="muted small"> · needs {Math.max(1, Math.min(20, dc - bonus))}+ on the die{dc - bonus <= 1 ? ', can’t fail' : dc - bonus > 20 ? ', can’t succeed' : ''}</span>
              )}
            </span>
            <button type="submit" className="button small" disabled={busy || dc === null}>Roll</button>
          </div>
        </>
      )}
      <ErrorNote error={error} />
      {rolls.length > 0 && (
        <ul className="conc-rolls" aria-live="polite">
          {rolls.map((r) => <li key={r.at} className={r.success ? 'success' : 'failure'}>{r.message}</li>)}
        </ul>
      )}
    </form>
  );
}
