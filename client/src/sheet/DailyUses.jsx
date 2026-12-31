// Rows of boxes for abilities used so many times a day, on a character's sheet and a companion's.
import { mathProps } from './math.js';

// Pools bigger than this show a count with buttons instead of a box for each use.
const MOST_BOXES = 30;

/** "3 rounds", "1 use", "1 point of burn". */
const amount = (n, unit) => `${n} ${n === 1 ? unit.replace(/^(\w+)s\b/, '$1') : unit}`;

/**
 * Abilities used so many times a day, a box for each use. A filled box is a use still there: click one to spend it
 * (and any after it), or click an empty one to get it back. Rest refills them all, but a kineticist's internal buffer
 * shows points stored, which stay through Rest.
 */
export default function DailyUses({ list, canEdit, onUsed }) {
  if (!list?.length) return null;
  return (
    <section className="daily-uses" aria-labelledby="daily-heading">
      <h2 id="daily-heading">Daily uses <span className="muted small">(filled boxes are left today; Rest refills them)</span></h2>
      <ul className="daily-list">
        {list.map((a) => {
          const left = a.max - a.used;
          const what = a.stored ? 'stored' : 'left';
          return (
            <li key={a.key}>
              <span className="daily-name"><strong>{a.name}</strong> <span className="muted small">{a.from}</span></span>
              {a.max <= MOST_BOXES ? (
                <span className="daily-boxes" role="group" aria-label={`${a.name}: ${amount(left, a.unit)} ${what} of ${a.max}`}>
                  {Array.from({ length: a.max }, (_, i) => (
                    <button
                      type="button"
                      key={i}
                      className={i < left ? 'daily-box full' : 'daily-box'}
                      disabled={!canEdit}
                      aria-label={i < left ? `Spend ${a.name} ${i + 1}` : `${a.stored ? 'Store' : 'Get back'} ${a.name} ${i + 1}`}
                      onClick={() => onUsed(a, i < left ? a.max - i : a.max - i - 1)}
                    />
                  ))}
                </span>
              ) : (
                canEdit && (
                  <span className="daily-count">
                    <button type="button" className="button small" disabled={left === 0} onClick={() => onUsed(a, a.used + 1)}>Use 1</button>
                    <button type="button" className="button ghost small" disabled={a.used === 0} onClick={() => onUsed(a, a.used - 1)}>Undo</button>
                  </span>
                )
              )}
              <span className="daily-left small">{left}/<span {...mathProps(`${a.name}: most a day`, a.math)}>{amount(a.max, a.unit)}</span>{a.stored && ` stored${a.lasting ? ', kept through Rest' : ''}`}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
