import { useState } from 'react';
import { BODY_SPOTS, READY, SLOTLESS, spotLabel, spotsFor } from '../../../shared/pf1e/slots.js';
import { describeItem } from '../../../shared/pf1e/homebrew.js';
import { materialName } from '../../../shared/pf1e/materials.js';
import { ActionNote } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';
import { ruleProps } from '../rules/ruleRef.js';
import ItemTweak from '../items/ItemTweak.jsx';

// The slot boxes down each side of the figure, and the point on the body each one points at (in the figure's 0–100 box).
const LEFT = ['head', 'headband', 'eyes', 'neck', 'shoulders', 'armor', 'wrists', 'main-hand'];
const RIGHT = ['chest', 'body', 'belt', 'hands', 'ring1', 'ring2', 'feet', 'off-hand'];
// Where each slot sits on the figure (a 100 × 150 box, facing you, so its right hand is on your left).
// The main hand and wrists are on the left like their boxes; gloves, rings and the off hand are on the right.
const POINT = {
  head: [50, 6], headband: [50, 10.5], eyes: [50, 15], neck: [50, 26], shoulders: [37, 32],
  chest: [50, 36], armor: [50, 47], body: [50, 58], belt: [50, 77],
  wrists: [26.5, 78], 'main-hand': [25, 88],
  hands: [73, 79], 'off-hand': [75, 87], ring1: [71.5, 92], ring2: [78.5, 92],
  feet: [41.5, 140],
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

/** A simple standing figure, the same on both sides, with a dot where each slot is worn and the open slot highlighted. */
function Figure({ items, open }) {
  const filled = new Set(items.map((i) => i.wornAt).filter(Boolean));
  // Arms and legs are thick round-ended lines: an outline stroke, then the body color on top.
  const limbs = [
    [33, 37, 25, 88], [67, 37, 75, 88], // arms
    [43, 80, 41.5, 140], [57, 80, 58.5, 140], // legs
  ];
  return (
    <svg className="figure" viewBox="12 0 76 150" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g className="figure-outline">
        {limbs.map(([x1, y1, x2, y2]) => <line key={`o${x1}${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="10.5" />)}
      </g>
      <g className="figure-fill">
        {limbs.map(([x1, y1, x2, y2]) => <line key={`f${x1}${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="9" />)}
      </g>
      <g className="figure-body">
        <rect x="45.5" y="21" width="9" height="9" rx="2" />
        <path d="M31 31 Q50 26 69 31 Q71 32 70.5 36 L66 82 Q50 87 34 82 L29.5 36 Q29 32 31 31 Z" />
        <circle cx="50" cy="13" r="9" />
      </g>
      {Object.entries(POINT).map(([key, [x, y]]) => (
        <circle key={key} cx={x} cy={y} r={open === key ? 3 : 2}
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
          <ItemTweak item={item} act={act} busy={busy} />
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
