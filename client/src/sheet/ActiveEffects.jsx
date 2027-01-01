import { describeBonuses } from '../../../shared/pf1e/magic.js';
import { timeLeft } from '../../../shared/pf1e/words.js';
import { ActionNote } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';
import { ruleProps } from '../rules/ruleRef.js';
import { mathProps } from './math.js';

/**
 * Spells and potions working on the character right now, already added into the numbers above,
 * with an End button for each, and the Rest for the night and An hour passes buttons.
 */
export default function ActiveEffects({ ch, onCharacter }) {
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const effects = ch.sheet.effects;
  const rest = () => {
    const what = [
      'HP heals by 1 per level',
      ch.sheet.spells.length && 'spells come back',
      ch.sheet.mythic && 'mythic power comes back',
      ch.sheet.daily?.some((d) => d.used > 0 && !d.stored) && 'daily abilities come back',
      ch.sheet.hp.nonlethal > 0 && 'nonlethal damage goes',
      effects.length && 'every spell, potion and ability on them ends',
    ].filter(Boolean).join(', ');
    if (window.confirm(`Rest ${ch.name} for the night? ${what[0].toUpperCase()}${what.slice(1)}.`)) act('/rest');
  };
  return (
    <section className="active-effects" aria-labelledby="effects-heading">
      {effects.length > 0 && (
        <>
          <h2 id="effects-heading">
            Active effects <span className="muted small">(already added into the numbers above)</span>
          </h2>
          <ul className="effect-list">
            {effects.map((e) => (
              <li key={e.id}>
                <strong {...ruleProps(e.ability?.key ? { kind: 'any', name: e.name.split(':')[0] } : { kind: 'spell', name: e.name })}>{e.name}</strong>{' '}
                <span className="small">
                  <EffectBonuses e={e} math={ch.sheet.math?.effects?.[e.id]} />
                  {e.note && `${describeBonuses(e.bonuses) ? '; ' : ''}${e.note}`}
                </span>
                <span className="muted small">
                  {/* Time left once it's counting down ("4 hours left", not "2400 rounds"), otherwise how long it lasts. */}
                  {e.roundsLeft ? ` · ${timeLeft(e.roundsLeft)} left` : e.duration && ` · ${e.duration}`}
                  {e.ability?.perRound && e.ability.daily && (() => {
                    // Rage and songs spend a round at the start of each turn, from what's left today.
                    const d = (ch.sheet.daily || []).find((x) => x.key === e.ability.daily);
                    const left = d ? d.max - d.used : 0;
                    return d ? ` · ${left} ${d.unit === 'rounds' ? `round${left === 1 ? '' : 's'}` : d.unit} left today` : '';
                  })()}
                  {e.source && e.source !== e.name && ` · from ${e.source}`}
                </span>
                {ch.canEdit && (
                  <button type="button" className="link-button small" disabled={busy} onClick={() => act(`/effects/${e.id}`, { method: 'DELETE' })}>
                    End
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {effects.length === 0 && <h2 id="effects-heading" className="visually-hidden">Rest</h2>}
      {ch.canEdit && (
        <div className="add-row">
          <button type="button" className="button ghost small" disabled={busy} onClick={rest}
            title="8 hours of sleep: heals 1 HP per level, spells and daily abilities come back, and everything running ends">
            Rest for the night
          </button>
          {/* An hour heals 1 nonlethal damage per level and runs out anything lasting an hour or less, rage included. */}
          <button type="button" className="button ghost small" disabled={busy} onClick={() => act('/hour')}
            title="Heals 1 nonlethal damage per level, and ends rage, songs and anything with an hour or less left">
            An hour passes
          </button>
        </div>
      )}
      <ActionNote note={note} />
    </section>
  );
}

/** An effect's bonuses, each right-clickable for what it really adds; one that adds nothing says so. */
function EffectBonuses({ e, math = [] }) {
  const shown = (e.bonuses || []).map((b, i) => ({ text: describeBonuses([b]), m: math[i] })).filter((x) => x.text);
  return shown.map(({ text, m }, i) => (
    <span key={i}>
      {i > 0 && ', '}
      <span {...mathProps(`${e.name}: ${text}`, m)}>{text}</span>
      {m && m.total === 0 && <span className="muted"> (adds nothing)</span>}
    </span>
  ));
}
