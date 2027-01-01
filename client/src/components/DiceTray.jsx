import { useId, useRef, useState } from 'react';
import { DICE, roll, diceText } from '../../../shared/pf1e/dice.js';
import { mathProps } from '../sheet/math.js';

const LOG_SIZE = 10;

/** Shows how a roll added up, like "d20 (13) + 5" or "2d6 (4 + 2) + 3". */
function breakdown(r) {
  const dice = `${r.count === 1 && r.sides === 20 ? '' : r.count}d${r.sides}`;
  const faces = r.rolls.length > 1 ? r.rolls.join(' + ') : r.rolls[0];
  const mod = r.modifier > 0 ? ` + ${r.modifier}` : r.modifier < 0 ? ` − ${-r.modifier}` : '';
  return `${dice} (${faces})${mod}`;
}

/** Calls out natural 20s and 1s on a single d20, and critical threats on attacks. */
function callout(r, critFrom) {
  if (r.sides !== 20 || r.count !== 1) return null;
  const n = r.rolls[0];
  if (critFrom && n >= critFrom) return n === 20 ? 'Natural 20: critical threat!' : 'Critical threat!';
  if (n === 20) return 'Natural 20!';
  if (n === 1) return 'Natural 1';
  return null;
}

/**
 * Plain dice from d4 to d100, plus one-tap quick rolls that already include a character's bonuses.
 * quickRolls is a list of groups: { title, rolls: [{ label, dice, critFrom?, math? }] }; math lets the bonus be right-clicked.
 * pickRolls is a longer list, like skills, shown in a drop-down.
 */
export default function DiceTray({ quickRolls = [], pickRolls = [], title = 'Dice' }) {
  const [log, setLog] = useState([]);
  const [count, setCount] = useState(1);
  const [modifier, setModifier] = useState(0);
  const [picked, setPicked] = useState('');
  const nextId = useRef(1);
  const ids = useId();

  const add = (label, dice, critFrom) => {
    const r = roll(dice);
    const entry = { id: nextId.current++, label, ...r, note: callout(r, critFrom) };
    setLog((l) => [entry, ...l].slice(0, LOG_SIZE));
  };

  // Keeps the count and modifier boxes to sensible numbers, even when they're left blank.
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.parseInt(v, 10) || 0));
  const rollPlain = (sides) => {
    const dice = { count: clamp(count, 1, 20), sides, modifier: clamp(modifier, -99, 99) };
    add(diceText(dice), dice);
  };

  const pick = pickRolls.find((p) => p.label === picked);
  const [latest, ...older] = log;

  return (
    <section className="dice-tray" aria-labelledby={`${ids}-title`}>
      <h2 id={`${ids}-title`}>{title}</h2>

      {quickRolls.filter((g) => g.rolls.length).map((g) => (
        <div className="quick-group" key={g.title}>
          <h3>{g.title}</h3>
          <div className="quick-rolls">
            {g.rolls.map((q, i) => (
              <button
                type="button"
                className="quick-roll"
                key={`${q.label}-${i}`}
                onClick={() => add(q.label, q.dice, q.critFrom)}
                title={`Roll ${diceText(q.dice)}`}
              >
                {q.label} <span className="muted" {...mathProps(q.label, q.math, true)}>{diceText(q.dice)}</span>
              </button>
            ))}
          </div>
        </div>
      ))}

      {pickRolls.length > 0 && (
        <div className="quick-group">
          <h3><label htmlFor={`${ids}-pick`}>Skill or ability check</label></h3>
          <div className="add-row">
            <select id={`${ids}-pick`} value={picked} onChange={(e) => setPicked(e.target.value)}>
              <option value="">Choose one…</option>
              {pickRolls.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label} ({diceText(p.dice)})
                </option>
              ))}
            </select>
            <button type="button" className="button small" disabled={!pick} onClick={() => add(pick.label, pick.dice)}>
              Roll
            </button>
          </div>
        </div>
      )}

      <div className="quick-group">
        <h3>Plain dice</h3>
        <div className="plain-dice">
          <label className="inline-label">
            Count
            <input type="number" min="1" max="20" value={count} onChange={(e) => setCount(e.target.value)} />
          </label>
          <label className="inline-label">
            Modifier
            <input type="number" min="-99" max="99" value={modifier} onChange={(e) => setModifier(e.target.value)} />
          </label>
        </div>
        <div className="quick-rolls">
          {DICE.map((sides) => (
            <button type="button" className="die-button" key={sides} onClick={() => rollPlain(sides)}>
              d{sides}
            </button>
          ))}
        </div>
      </div>

      {/* Screen readers announce each new result. */}
      <div className="roll-result" aria-live="polite">
        {latest ? (
          <>
            <span className="roll-label">{latest.label}</span>
            {/* A new key replays the little pop for every roll. */}
            <span className="roll-total" key={latest.id}>{latest.total}</span>
            <span className="roll-math">{breakdown(latest)}</span>
            {latest.note && <span className="roll-note">{latest.note}</span>}
          </>
        ) : (
          <span className="muted">Press a roll or a die and the result shows here.</span>
        )}
      </div>

      {older.length > 0 && (
        <div className="roll-log">
          <div className="title-row">
            <h3>Earlier rolls</h3>
            <button type="button" className="link-button" onClick={() => setLog([])}>Clear</button>
          </div>
          <ol>
            {older.map((r) => (
              <li key={r.id}>
                <span>{r.label}</span> <strong>{r.total}</strong>{' '}
                <span className="muted small">{breakdown(r)}{r.note && ` · ${r.note}`}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
