import { useState } from 'react';
import { CONDITIONS, CONDITION_NAMES, describeConditions } from '../../../shared/pf1e/conditions.js';
import { ruleProps } from '../rules/ruleRef.js';
import { ActionNote } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';

const title = (name) => name[0].toUpperCase() + name.slice(1);

/**
 * The character's conditions, in a fight or not: each with a reminder of what it does, and what they add up to.
 * The owner and the GM can add and remove them. Shaken twice becomes frightened, and fatigued twice exhausted.
 */
export default function Conditions({ ch, onCharacter }) {
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const [pick, setPick] = useState('shaken');
  const [custom, setCustom] = useState('');
  const [rounds, setRounds] = useState('');
  const active = ch.activeConditions || [];
  const summary = describeConditions(active.map((k) => k.name));
  if (!active.length && !ch.canEdit) return null;

  const add = async (e) => {
    e.preventDefault();
    const name = pick === 'other' ? custom.trim() : pick;
    if (!name) return;
    if (await act('/conditions', { body: { name, rounds: rounds || null } })) {
      setRounds('');
      setCustom('');
    }
  };

  return (
    <div className="sheet-conditions" aria-label="Conditions">
      <p className="conditions">
        Conditions:{' '}
        {active.length ? active.map((k) => (
          <span className="chip" key={k.id} title={CONDITIONS[k.name]?.note} {...ruleProps({ kind: 'condition', name: k.name })}>
            {title(k.name)}
            {k.roundsRemaining ? ` (${k.roundsRemaining} ${k.roundsRemaining === 1 ? 'round' : 'rounds'})` : ''}
            {ch.canEdit && (
              <button type="button" className="chip-x" aria-label={`End ${k.name}`} disabled={busy}
                onClick={() => act(`/conditions/${k.id}`, { method: 'DELETE' })}>×</button>
            )}
          </span>
        )) : <span className="muted small">none</span>}
      </p>
      {summary && <p className="small condition-sum">Counted above: {summary}.</p>}
      {active.some((k) => CONDITIONS[k.name]) && (
        <ul className="condition-notes small">
          {active.filter((k) => CONDITIONS[k.name]).map((k) => <li key={k.id}><strong>{title(k.name)}:</strong> {CONDITIONS[k.name].note}</li>)}
        </ul>
      )}
      <ActionNote note={note} />
      {ch.canEdit && (
        <form className="add-row condition-add" onSubmit={add}>
          <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Condition to add">
            {CONDITION_NAMES.map((n) => <option key={n} value={n}>{title(n)}</option>)}
            <option value="other">Something else…</option>
          </select>
          {pick === 'other' && (
            <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={40} placeholder="Like Cursed" aria-label="Condition name" />
          )}
          <input type="number" min="1" max="1000" value={rounds} onChange={(e) => setRounds(e.target.value)} placeholder="rounds"
            aria-label="Rounds (blank for until removed)" className="count wide" />
          <button type="submit" className="button small" disabled={busy}>Add</button>
        </form>
      )}
    </div>
  );
}
