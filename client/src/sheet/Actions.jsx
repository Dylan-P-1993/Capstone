import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { describeBonuses } from '../../../shared/pf1e/magic.js';
import { ActionNote } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';
import { countOf } from '../../../shared/pf1e/words.js';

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
  const [gather, setGather] = useState('none');
  const [fromBuffer, setFromBuffer] = useState(false);
  const [allies, setAllies] = useState([]);
  const picked = a.options?.find((o) => o.value === choice);
  // Burn a blast still adds after gathering power, which a point from the internal buffer can take 1 off.
  const burnLeft = Math.max(0, (picked?.burn || 0) - (a.gather?.find((g) => g.value === gather)?.less || 0));
  const canBuffer = a.buffer?.left > 0 && burnLeft > 0;
  const creatures = useShapes(open ? picked?.creature : null);
  const [creature, setCreature] = useState('');
  const on = a.active.length > 0;
  const full = on && !(a.most && a.active.length < a.most);
  const blocked = (a.blockedBy || []).find((n) => ch.sheet.conditions.includes(n));
  const needsForm = a.options || a.target || (a.party && party.some((p) => p.id !== ch.id));
  const what = [describeBonuses(a.bonuses || []), a.dice && `+${a.dice} damage`, a.tempHp && `${a.tempHp} temporary HP`].filter(Boolean).join(', ');
  const go = () => {
    onStart(a, { ...(a.options && { choice }), ...(a.target && { target }), ...(a.party && { allies }), ...(picked?.creature && { creature }), ...(a.gather && { gather }), ...(canBuffer && fromBuffer && { buffer: true }) });
    setOpen(false);
    setTarget('');
    setGather('none');
    setFromBuffer(false);
  };
  // Out of uses, unless a pick costs nothing (a blast with no infusion, inspiration on a trained Knowledge check).
  const short = a.daily && !a.regain && !a.burnCost && !a.options?.some((o) => o.cost === 0) && a.daily.left < (a.cost === 'all' ? 1 : Number(a.cost) || 1);
  const why = a.full ? 'The buffer is full' : a.waiting ? (a.needs?.includes('bloodrage') ? 'Only while bloodraging' : 'Only while raging') : a.spent ? 'Already used this rage' : full ? 'Already on'
    : a.regain ? (a.daily && a.daily.left >= a.daily.max ? 'Already full' : null)
      : short ? (a.cost > 1 ? `Takes ${a.cost} ${a.daily.unit}` : `No ${a.daily.unit} left today`) : blocked ? `Not while ${blocked}` : null;
  return (
    <li className={a.needs ? 'action-sub' : undefined}>
      <div>
        <strong>{a.name}</strong> <span className="muted small">{a.from !== 'Combat' && a.from}</span>
        {what && <span className="small"> {what}</span>}
        {a.note && <div className="muted small">{a.note}</div>}
        {a.powers?.length > 0 && <div className="muted small">{a.powersLabel || 'Rage powers'}: {a.powers.join(', ')}</div>}
        <div className="muted small">
          {[a.needs && (a.needs.includes('bloodrage') ? 'while bloodraging' : 'while raging'), a.oncePer && 'once per rage', a.stance && 'stance, one at a time',
            a.cost && `costs ${a.cost === 'all' ? `all ${a.daily?.unit || ''}` : countOf(a.cost, a.daily?.unit || '')}`,
            a.daily && `${countOf(a.daily.left, a.daily.unit)} left${a.perRound ? ', one each round' : ''}`,
            a.untilTurn && 'until your next turn', a.rounds && `${a.rounds} round${a.rounds === 1 ? '' : 's'}`,
            a.afterEnd && `${a.afterEnd.condition} afterward`, on && 'on now'].filter(Boolean).join(' · ')}
        </div>
      </div>
      {ch.canEdit && (
        <div className="action-buttons">
          <button type="button" className="button small" disabled={busy || Boolean(why)} title={why || undefined}
            onClick={() => (needsForm ? setOpen((v) => !v) : onStart(a, {}))}>
            {needsForm && open ? 'Cancel' : a.regain ? 'Regain 1' : a.instant ? 'Use' : 'Start'}
          </button>
        </div>
      )}
      {open && (
        <form className="action-form" onSubmit={(e) => { e.preventDefault(); go(); }}>
          {a.options && (
            <label className="inline-label">{a.name === 'Favored enemy' ? 'Bonus' : 'Which'}{' '}
              <select value={choice} onChange={(e) => { setChoice(e.target.value); setCreature(''); }}>
                {a.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          )}
          {picked?.creature && (
            <label className="inline-label">{picked.creature.type === 'plant' ? 'Plant' : 'Animal'}{' '}
              <select value={creature} required onChange={(e) => setCreature(e.target.value)}>
                <option value="">{creatures ? 'Pick one' : 'Loading…'}</option>
                {(creatures || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
          )}
          {a.gather && picked?.burn > 0 && (
            <label className="inline-label">Gathered power{' '}
              <select value={gather} onChange={(e) => setGather(e.target.value)}>
                {a.gather.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
            </label>
          )}
          {canBuffer && (
            <label className="inline-label small">
              <input type="checkbox" checked={fromBuffer} onChange={(e) => setFromBuffer(e.target.checked)} /> Spend 1 point from the internal buffer for 1 burn ({a.buffer.left} stored)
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
          <button type="submit" className="button small" disabled={busy || (a.target && !target.trim()) || (picked?.creature && !creature)}>{a.instant ? 'Use' : 'Start'} {a.name.toLowerCase()}</button>
        </form>
      )}
    </li>
  );
}

// The animals or plants of each size, kept while the app is open.
const shapes = new Map();

/** The creatures a form can become ({ type, size }), loaded when the form is picked; null while loading. */
function useShapes(spec) {
  const key = spec ? `${spec.type}:${spec.size}` : null;
  const [list, setList] = useState(() => (key ? shapes.get(key) || null : null));
  useEffect(() => {
    if (!key) return undefined;
    if (shapes.has(key)) { setList(shapes.get(key)); return undefined; }
    setList(null);
    const controller = new AbortController();
    api(`/rules/shapes?type=${encodeURIComponent(spec.type)}&size=${encodeURIComponent(spec.size)}`, { signal: controller.signal })
      .then((r) => { shapes.set(key, r.creatures); setList(r.creatures); })
      .catch(() => {});
    return () => controller.abort();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return list;
}
