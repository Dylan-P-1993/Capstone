import { useState } from 'react';
import { BODY_SPOTS, READY, SLOTLESS, spotLabel, spotsFor } from '../../../shared/pf1e/slots.js';
import { describeItem } from '../../../shared/pf1e/homebrew.js';
import { materialName } from '../../../shared/pf1e/materials.js';
import { ActionNote } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';
import { ruleProps } from '../rules/ruleRef.js';

// The slot boxes down each side of the figure, and the point on the body each one points at (in the figure's 0–100 box).
const LEFT = ['head', 'headband', 'eyes', 'neck', 'shoulders', 'armor', 'wrists', 'main-hand'];
const RIGHT = ['chest', 'body', 'belt', 'hands', 'ring1', 'ring2', 'feet', 'off-hand'];
const POINT = {
  head: [50, 7], headband: [50, 4], eyes: [52, 9], neck: [50, 17], shoulders: [36, 22], armor: [50, 32], wrists: [24, 46],
  'main-hand': [20, 54], chest: [56, 28], body: [50, 38], belt: [50, 50], hands: [80, 54], ring1: [78, 57], ring2: [81, 58],
  feet: [56, 96], 'off-hand': [80, 54],
};
const SPOT = Object.fromEntries(BODY_SPOTS.map((s) => [s.key, s]));

/**
 * The Gear section: a figure with a box for every place gear is worn, and next to it the list of what's worn and ready.
 * Picking a box shows what's there and what from the pack could go there.
 */
export default function GearSlots({ ch, onCharacter }) {
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const [open, setOpen] = useState(null);
  const at = (spot) => ch.items.find((i) => i.wornAt === spot);
  const slotless = ch.items.filter((i) => i.wornAt === SLOTLESS);
  // Weapons on the Attacks list but not in a hand, and worn items with no free place for them.
  const loose = ch.items.filter((i) => i.equipped && (!i.wornAt || i.wornAt === READY) && (i.category !== 'gear' || i.bonuses?.length));
  const worn = ch.items.filter((i) => i.wornAt && i.wornAt !== READY);

  const box = (key) => {
    const item = at(key);
    // A two-handed weapon in the main hand fills the off hand too.
    const both = key === 'off-hand' && !item && at('main-hand')?.twoHanded && !at('main-hand')?.ranged ? at('main-hand') : null;
    return (
      <button key={key} type="button" className={`slot-box ${item || both ? 'filled' : ''} ${open === key ? 'open' : ''}`}
        onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key} aria-label={`${SPOT[key].label}: ${item ? materialName(item) : both ? `${both.name} (both hands)` : 'empty'}`}>
        <span className="slot-label">{SPOT[key].label}</span>
        <span className="slot-item">{item ? materialName(item) : both ? `${both.name} (both hands)` : 'Empty'}</span>
      </button>
    );
  };

  return (
    <section className="gear-slots" aria-labelledby="gear-slots-heading">
      <h2 id="gear-slots-heading">Gear <span className="muted small">(pick a slot to put something on or take it off)</span></h2>
      <ActionNote note={note} />
      <div className="gear-layout">
        <div className="body-chart">
          <div className="slot-column">{LEFT.map(box)}</div>
          <Figure items={ch.items} open={open} />
          <div className="slot-column">{RIGHT.map(box)}</div>
          <div className="slotless-row">
            <button type="button" className={`slot-box wide ${slotless.length ? 'filled' : ''} ${open === SLOTLESS ? 'open' : ''}`}
              onClick={() => setOpen(open === SLOTLESS ? null : SLOTLESS)} aria-expanded={open === SLOTLESS}>
              <span className="slot-label">Slotless</span>
              <span className="slot-item">{slotless.length ? slotless.map((i) => i.name).join(', ') : 'Ioun stones and other slotless items'}</span>
            </button>
          </div>
        </div>
        <WornList worn={worn} loose={loose} ch={ch} act={act} busy={busy} />
      </div>
      {open && <SlotPanel spot={open} ch={ch} act={act} busy={busy} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** A simple standing figure, with dots on the body where gear is worn and the open slot highlighted. */
function Figure({ items, open }) {
  const filled = new Set(items.map((i) => i.wornAt).filter(Boolean));
  return (
    <svg className="figure" viewBox="14 0 72 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g className="figure-body">
        <circle cx="50" cy="9" r="6.5" />
        <path d="M43 16 h14 l2 3 l9 3 q4 1 5 6 l4 26 q0.5 3 -2 3.5 q-2.5 0.4 -3 -2.5 l-4 -22 l-1 0 l0 22 l2 40 q0 3 -3 3 h-4 q-2 0 -2 -3 l-2 -34 h-2 l-2 34 q0 3 -2 3 h-4 q-3 0 -3 -3 l2 -40 l0 -22 l-1 0 l-4 22 q-0.5 2.9 -3 2.5 q-2.5 -0.5 -2 -3.5 l4 -26 q1 -5 5 -6 l9 -3 z" />
      </g>
      {Object.entries(POINT).map(([key, [x, y]]) => (
        <circle key={key} cx={x} cy={y} r={open === key ? 2.6 : 1.6}
          className={`figure-dot ${filled.has(key) ? 'filled' : ''} ${open === key ? 'open' : ''}`} />
      ))}
    </svg>
  );
}

/** Everything worn or ready, with what it does and a button to take it off. */
function WornList({ worn, loose, ch, act, busy }) {
  const order = (i) => [...BODY_SPOTS.map((s) => s.key), SLOTLESS].indexOf(i.wornAt);
  return (
    <div className="worn-list">
      <h3 className="small-heading">Worn and ready</h3>
      {worn.length || loose.length ? (
        <ul className="item-list">
          {[...worn].sort((a, b) => order(a) - order(b)).map((i) => (
            <WornLine key={i.id} item={i} where={spotLabel(i.wornAt)} ch={ch} act={act} busy={busy} />
          ))}
          {loose.map((i) => (
            <WornLine key={i.id} item={i} where={i.category === 'weapon' ? 'Ready, not in hand' : 'Worn, no free slot'} ch={ch} act={act} busy={busy} />
          ))}
        </ul>
      ) : (
        <p className="muted">Nothing worn yet. Pick a slot, or use Equip in the inventory.</p>
      )}
    </div>
  );
}

function WornLine({ item, where, ch, act, busy }) {
  const summary = describeItem(item, { charges: false });
  return (
    <li className="item-line">
      <div className="item-main">
        <span className="item-name" {...(item.entryId ? ruleProps({ id: item.entryId }) : {})}>{materialName(item)}</span>
        <span className="muted small"> · {where}</span>
        {summary && <div className="muted small">{summary}</div>}
      </div>
      {ch.canEdit && (
        <div className="item-actions">
          {item.category === 'weapon' && (!item.wornAt || item.wornAt === READY) && spotsFor(item).length > 0 && (
            <button type="button" className="button small ghost" disabled={busy} onClick={() => act(`/items/${item.id}/equip`, { body: { equipped: true } })}>
              Draw
            </button>
          )}
          <button type="button" className="button small ghost" disabled={busy} onClick={() => act(`/items/${item.id}/equip`, { body: { equipped: false } })}>
            {item.category === 'weapon' ? 'Put away' : 'Take off'}
          </button>
        </div>
      )}
    </li>
  );
}

/** One slot opened up: what's in it, and what from the pack fits there. */
function SlotPanel({ spot, ch, act, busy, onClose }) {
  const here = ch.items.filter((i) => i.wornAt === spot);
  const fits = ch.items.filter((i) => i.wornAt !== spot && spotsFor(i).includes(spot)
    // Plain gear with no slot could go anywhere, so only offer it for the slotless row.
    && !(i.category === 'gear' && !i.slot && !i.bonuses?.length && spot !== SLOTLESS));
  const put = (item) => act(`/items/${item.id}/equip`, { body: { equipped: true, at: spot } });
  return (
    <div className="slot-panel" role="region" aria-label={`${spotLabel(spot)} slot`}>
      <div className="slot-panel-head">
        <h3 className="small-heading">{spotLabel(spot)}</h3>
        <button type="button" className="link-button" onClick={onClose}>Close</button>
      </div>
      {here.length ? here.map((i) => (
        <p key={i.id} className="slot-here">
          <strong {...(i.entryId ? ruleProps({ id: i.entryId }) : {})}>{materialName(i)}</strong>
          {describeItem(i, { charges: false }) && <span className="muted small"> · {describeItem(i, { charges: false })}</span>}
          {ch.canEdit && (
            <button type="button" className="button small ghost" disabled={busy} onClick={() => act(`/items/${i.id}/equip`, { body: { equipped: false } })}>
              Take off
            </button>
          )}
        </p>
      )) : <p className="muted small">Nothing here.</p>}
      {ch.canEdit && (fits.length ? (
        <>
          <p className="small">Put on:</p>
          <ul className="slot-choices">
            {fits.map((i) => (
              <li key={i.id}>
                <button type="button" className="button small" disabled={busy} onClick={() => put(i)}>{materialName(i)}</button>
                {i.wornAt && <span className="muted small"> ({i.wornAt === READY ? 'ready, out of hand' : `now on ${spotLabel(i.wornAt).toLowerCase()}`})</span>}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted small">Nothing in the inventory fits here. Add something below.</p>
      ))}
    </div>
  );
}
