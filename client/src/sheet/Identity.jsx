import { useState } from 'react';
import { ALIGNMENTS } from '../../../shared/pf1e/build.js';
import { closeAlignments, GRACE_SKILLS, IDENTITY_NAMES } from '../../../shared/pf1e/identity.js';
import { ActionNote } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';

const graceable = (name) => GRACE_SKILLS.some((g) => name === g || name.startsWith(`${g} (`));

/**
 * A vigilante's two identities, like two sheets for one person: a switch between them, and each one's name, alignment
 * and look. The one they're in sets the name on the sheet and in fights, the alignment, which talents work, and the gear
 * worn (each identity keeps its own). The owner and the GM can switch and edit; everyone else sees who they are now.
 */
export default function Identity({ ch, onCharacter }) {
  const id = ch.sheet.identity;
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const [open, setOpen] = useState(false);
  if (!id) return null;
  const changing = (ch.sheet.effects || []).find((e) => e.ability?.key === 'identity-change');
  const save = (body) => act('/identity', { method: 'PATCH', body });
  const choices = [
    ['social', id.social.name],
    ['vigilante', id.vigilante.name || 'unnamed'],
    ...(id.mundane ? [['mundane', 'a stranger']] : []),
  ];
  const unnamed = ch.canEdit && !id.vigilante.name;
  const skills = (ch.sheet.skills || []).map((k) => k.name).filter(graceable);

  return (
    <section className="identity" aria-label="Identity">
      <div className="identity-switch" role="group" aria-label="Which identity they’re in">
        {choices.map(([key, name]) => (
          <button key={key} type="button" className={`identity-pick${id.now === key ? ' on' : ''}`} aria-pressed={id.now === key}
            disabled={!ch.canEdit || busy || Boolean(changing) || id.now === key}
            title={id.now === key ? `In the ${key} identity now` : `Change to the ${key} identity (${id.change.label})`}
            onClick={() => act('/identity', { body: { to: key } })}>
            <span className="identity-kind">{IDENTITY_NAMES[key]}</span>
            <span className="identity-name">{name}</span>
          </button>
        ))}
      </div>
      <p className="small muted identity-time">
        {changing
          ? `${changing.name}: ${changing.roundsLeft} ${changing.roundsLeft === 1 ? 'round' : 'rounds'} left. End it under Active effects to stop.`
          : `Changing takes ${id.change.label}.`}
      </p>
      <ActionNote note={note} />
      <details className="identity-both" open={open || unnamed} onToggle={(e) => setOpen(e.target.open)}>
        <summary>Both identities{unnamed && <span className="ranks-left small">name your vigilante</span>}</summary>
        <div className="identity-cards">
          <div className="identity-card">
            <h3>Social</h3>
            <p className="small"><strong>{id.social.name}</strong> · {id.social.alignment || 'no alignment'}</p>
            <p className="muted small">The character’s own name and alignment, changed with Change build.</p>
            <Look value={id.social.look} canEdit={ch.canEdit} label="How the social identity looks and acts"
              onSave={(look) => save({ social: { look } })} />
          </div>
          <div className="identity-card">
            <h3>Vigilante</h3>
            {ch.canEdit ? (
              <>
                <label className="inline-label small">Name
                  <input defaultValue={id.vigilante.name} maxLength={80} placeholder="Like The Crow" autoFocus={unnamed}
                    onBlur={(e) => e.target.value.trim() !== id.vigilante.name && save({ vigilante: { name: e.target.value } })}
                    onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />
                </label>
                <label className="inline-label small">Alignment
                  <select value={id.vigilante.alignment || ''} onChange={(e) => save({ vigilante: { alignment: e.target.value } })}>
                    {ALIGNMENTS.filter((a) => closeAlignments(id.social.alignment, a)).map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </label>
                <p className="muted small">At most one step from {id.social.alignment || 'the social one'} on each axis.</p>
              </>
            ) : (
              <p className="small"><strong>{id.vigilante.name || 'unnamed'}</strong> · {id.vigilante.alignment || 'no alignment'}</p>
            )}
            <Look value={id.vigilante.look} canEdit={ch.canEdit} label="How the vigilante looks and acts"
              onSave={(look) => save({ vigilante: { look } })} />
          </div>
        </div>
        {id.graceSlots > 0 && (
          <div className="identity-grace small">
            <strong>Social Grace</strong> <span className="muted">(+4 while in the social identity)</span>:{' '}
            {Array.from({ length: id.graceSlots }, (_, i) => (
              ch.canEdit ? (
                <select key={i} value={id.grace[i] || ''} aria-label={`Social Grace skill ${i + 1}`}
                  onChange={(e) => save({ grace: Object.assign([...id.grace], { [i]: e.target.value }).filter(Boolean) })}>
                  <option value="">Choose a skill…</option>
                  {skills.filter((s) => s === id.grace[i] || !id.grace.includes(s)).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              ) : <span key={i}>{i > 0 && ', '}{id.grace[i] || 'not picked'}</span>
            ))}
          </div>
        )}
        <p className="muted small">Each identity keeps its own worn gear: what’s worn when you change stays with that identity, and the other one’s goes back on.</p>
      </details>
    </section>
  );
}

/** A line or two on how an identity looks, saved when the box loses focus. */
function Look({ value, canEdit, label, onSave }) {
  if (!canEdit) return value ? <p className="small identity-look">{value}</p> : null;
  return (
    <textarea className="identity-look" aria-label={label} defaultValue={value} maxLength={500} rows={2}
      placeholder="Like Tall, plain coat, always polite"
      onBlur={(e) => e.target.value.trim() !== value && onSave(e.target.value)} />
  );
}
