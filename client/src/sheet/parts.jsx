import { ErrorNote } from '../components/Loading.jsx';
import { mathProps } from './math.js';

/** What the last spell, potion or rest did, read out to screen readers too. */
export function ActionNote({ note }) {
  return (
    <div aria-live="polite">
      {note?.text && <p className="action-note">{note.text}</p>}
      <ErrorNote error={note?.error} />
    </div>
  );
}

/** Asks who a spell or potion is for: this character or someone else in the party. */
export function TargetChooser({ self, others, onPick, onCancel, disabled }) {
  return (
    <div className="target-chooser" role="group" aria-label="Who is it for?">
      <span className="small">On whom?</span>
      <button type="button" className="button small" disabled={disabled} onClick={() => onPick(null)}>
        {self}
      </button>
      {others.map((o) => (
        <button type="button" className="button ghost small" key={o.id} disabled={disabled} onClick={() => onPick(o.id)}>
          {o.name}
        </button>
      ))}
      <button type="button" className="link-button small" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

/** Filled and empty dots, like the mythic power tracker. */
export function Pips({ total, filled, label }) {
  if (!total) return null;
  return (
    <span className="power-pips" role="img" aria-label={label}>
      {Array.from({ length: Math.min(total, 20) }, (_, i) => <span key={i} className={i < filled ? 'pip full' : 'pip'} />)}
    </span>
  );
}

/**
 * A list like "fire 10, cold 5" or "5/—, 2/adamantine", each part right-clickable for its math. keyOf finds the part's
 * kind (fire, —), which is how math is looked up; a part with no math stays plain.
 */
export function Listed({ text, math = {}, keyOf, title }) {
  return String(text).split(', ').map((p, i) => {
    const k = keyOf(p);
    return <span key={p}>{i > 0 && ', '}<span {...mathProps(title(k || ''), math?.[k])}>{p}</span></span>;
  });
}
