import { useState } from 'react';
import { describeBonuses } from '../../../shared/pf1e/magic.js';
import { ActionNote } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';

/**
 * Abilities switched on in play: rage, smite evil, inspire courage, Power Attack, charging. Starting one adds its
 * effect to the numbers and spends its daily use; it shows under Active effects with an End button.
 */
export default function Actions({ ch, party, onCharacter }) {
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const list = ch.sheet.actions || [];
  if (!list.length) return null;
  const classOnes = list.filter((a) => a.from !== 'Combat');
  const combat = list.filter((a) => a.from === 'Combat');
  const start = (a, body) => act('/actions', { body: { key: a.key, ...body } });
  return (
    <section className="actions" aria-labelledby="actions-heading">
      <h2 id="actions-heading">Actions <span className="muted small">(start one and it goes into the numbers; End it under Active effects)</span></h2>
      <ul className="action-list">
        {[...classOnes, ...combat].map((a) => (
          <ActionLine key={a.key} a={a} ch={ch} party={party} busy={busy} onStart={start} />
        ))}
      </ul>
      <ActionNote note={note} />
    </section>
  );
}

function ActionLine({ a, ch, party, busy, onStart }) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState(a.options?.[0]?.value || '');
  const [target, setTarget] = useState('');
  const [allies, setAllies] = useState([]);
  const on = a.active.length > 0;
  const full = on && !(a.most && a.active.length < a.most);
  const empty = a.daily && a.daily.left < 1;
  const blocked = (a.blockedBy || []).find((n) => ch.sheet.conditions.includes(n));
  const needsForm = a.options || a.target || (a.party && party.some((p) => p.id !== ch.id));
  const what = [describeBonuses(a.bonuses || []), a.dice && `+${a.dice} damage`, a.tempHp && `${a.tempHp} temporary HP`].filter(Boolean).join(', ');
  const go = () => {
    onStart(a, { ...(a.options && { choice }), ...(a.target && { target }), ...(a.party && { allies }) });
    setOpen(false);
    setTarget('');
  };
  const why = full ? 'Already on' : empty ? `No ${a.daily.unit} left today` : blocked ? `Not while ${blocked}` : null;
  return (
    <li>
      <div>
        <strong>{a.name}</strong> <span className="muted small">{a.from !== 'Combat' && a.from}</span>
        {what && <span className="small"> {what}</span>}
        {a.note && <div className="muted small">{a.note}</div>}
        <div className="muted small">
          {[a.daily && `${a.daily.left} ${a.daily.unit} left${a.perRound ? ', one each round' : ''}`,
            a.untilTurn && 'until your next turn', a.rounds && `${a.rounds} rounds`,
            a.afterEnd && `${a.afterEnd.condition} afterward`, on && 'on now'].filter(Boolean).join(' · ')}
        </div>
      </div>
      {ch.canEdit && (
        <div className="action-buttons">
          <button type="button" className="button small" disabled={busy || Boolean(why)} title={why || undefined}
            onClick={() => (needsForm ? setOpen((v) => !v) : onStart(a, {}))}>
            {needsForm && open ? 'Cancel' : 'Start'}
          </button>
        </div>
      )}
      {open && (
        <form className="action-form" onSubmit={(e) => { e.preventDefault(); go(); }}>
          {a.options && (
            <label className="inline-label">{a.name === 'Favored enemy' ? 'Bonus' : 'Which'}{' '}
              <select value={choice} onChange={(e) => setChoice(e.target.value)}>
                {a.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          )}
          {a.target && (
            <label className="inline-label">{a.key === 'favored-enemy' || a.key === 'bane' ? 'Creature type' : 'Target'}{' '}
              <input value={target} maxLength={60} required onChange={(e) => setTarget(e.target.value)} />
            </label>
          )}
          {a.party && party.filter((p) => p.id !== ch.id).length > 0 && (
            <fieldset className="action-allies">
              <legend className="small">Allies who hear it</legend>
              {party.filter((p) => p.id !== ch.id).map((p) => (
                <label key={p.id} className="small">
                  <input type="checkbox" checked={allies.includes(p.id)}
                    onChange={(e) => setAllies((list) => (e.target.checked ? [...list, p.id] : list.filter((x) => x !== p.id)))} /> {p.name}
                </label>
              ))}
            </fieldset>
          )}
          <button type="submit" className="button small" disabled={busy || (a.target && !target.trim())}>Start {a.name.toLowerCase()}</button>
        </form>
      )}
    </li>
  );
}
