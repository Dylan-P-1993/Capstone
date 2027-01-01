import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { ActionNote, Pips, TargetChooser } from './parts.jsx';
import { useSheetAction } from './useSheetAction.js';
import { mathProps } from './math.js';
import { zeroLevelName } from '../../../shared/pf1e/words.js';

const ABILITY_WORDS = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const ORDINALS = ['Cantrips', '1st level', '2nd level', '3rd level', '4th level', '5th level', '6th level', '7th level', '8th level', '9th level'];
/** A spell level as a heading: "Orisons" for a cleric's 0-level spells, "2nd level". */
const levelLabel = (classId, level) => (level === 0 ? zeroLevelName(classId) : ORDINALS[level]);
const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/**
 * Each casting class's spells for today: slots or prepared copies left, a Cast button on every spell,
 * and a way to add spells from the class's own spell list.
 */
export default function Spellbook({ ch, party, rulesBase, onCharacter }) {
  const { act, note, busy } = useSheetAction(ch.id, onCharacter);
  const classes = ch.sheet.spells;
  if (!classes.length) return null;
  return (
    <section className="spells" id="spells" aria-labelledby="spells-heading">
      <h2 id="spells-heading">Spells</h2>
      <ActionNote note={note} />
      {classes.map((sp) => (
        <ClassSpells key={sp.classId} sp={sp} ch={ch} party={party} rulesBase={rulesBase} act={act} busy={busy} />
      ))}
    </section>
  );
}

function ClassSpells({ sp, ch, party, rulesBase, act, busy }) {
  const [adding, setAdding] = useState(false);
  const canEdit = ch.canEdit;
  return (
    <div className="class-spells">
      <h3>
        {sp.className}{' '}
        <span className="muted small">
          <span {...mathProps(`${sp.className} caster level`, sp.math?.casterLevel)}>caster level {sp.casterLevel}</span>
          {' · '}<span {...mathProps(`${sp.className} concentration`, sp.math?.concentration, true)}>concentration {signed(sp.concentration)}</span> · casts with {ABILITY_WORDS[sp.ability] || sp.ability.toUpperCase()}
        </span>
      </h3>
      {sp.noTable ? (
        <p className="muted">
          Save DC is <span {...mathProps(`${sp.className} save DC`, sp.math?.dc)}>{sp.dcBase}</span> + the spell’s level. Spells per day are in the{' '}
          <Link to={`${rulesBase}/entry/${sp.classId}`}>{sp.className} class table</Link>.
        </p>
      ) : sp.levels.length === 0 ? (
        <p className="muted">No spells at this level yet.</p>
      ) : (
        <>
          <p className="small muted">
            {sp.spontaneous
              ? 'Cast any spell you know from an open slot of its level.'
              : 'Prepare copies of your spells for the day. Casting one uses up a copy; Rest for the night to get them back.'}
          </p>
          {sp.levels.map((lvl) => (
            <SpellLevel key={lvl.level} sp={sp} lvl={lvl} ch={ch} party={party} rulesBase={rulesBase} act={act} busy={busy} editing={adding} />
          ))}
          {canEdit && (adding ? (
            <AddSpells sp={sp} ch={ch} act={act} busy={busy} onDone={() => setAdding(false)} />
          ) : (
            <button type="button" className="button ghost small" onClick={() => setAdding(true)}>
              Add or remove {sp.className.toLowerCase()} spells
            </button>
          ))}
        </>
      )}
    </div>
  );
}

/** One spell level: how many are left today, and the spells at that level. */
function SpellLevel({ sp, lvl, ch, party, rulesBase, act, busy, editing }) {
  const canEdit = ch.canEdit;
  const cantrips = lvl.level === 0;
  let count;
  // The number of slots can be right-clicked for its math.
  const slots = <span {...mathProps(`${levelLabel(sp.classId, lvl.level)}: spells a day`, lvl.slotsMath)}>{lvl.slots}</span>;
  let shown;
  if (sp.spontaneous) count = cantrips ? 'at will' : `${lvl.left} of ${lvl.slots} left today`;
  else if (cantrips) count = `${lvl.prepared} of ${lvl.slots} prepared · at will`;
  else if (!lvl.prepared) count = `none prepared yet · ${lvl.slots} slot${lvl.slots === 1 ? '' : 's'}`;
  else count = `${lvl.left} of ${lvl.prepared} left · ${lvl.prepared} of ${lvl.slots} prepared`;
  if (sp.spontaneous) shown = cantrips ? 'at will' : <>{lvl.left} of {slots} left today</>;
  else if (cantrips) shown = <>{lvl.prepared} of {slots} prepared · at will</>;
  else if (!lvl.prepared) shown = <>none prepared yet · {slots} slot{lvl.slots === 1 ? '' : 's'}</>;
  else shown = <>{lvl.left} of {lvl.prepared} left · {lvl.prepared} of {slots} prepared</>;
  return (
    <div className={`spell-level${lvl.castable ? '' : ' unusable'}`}>
      <div className="spell-level-head">
        <h4>
          {levelLabel(sp.classId, lvl.level)} <span className="muted small" {...mathProps(`${levelLabel(sp.classId, lvl.level)}: save DC`, lvl.dcMath)}>DC {lvl.dc}</span>
          {lvl.bonus > 0 && <span className="muted small" {...mathProps(`${levelLabel(sp.classId, lvl.level)}: spells a day`, lvl.perDayMath)}> · +{lvl.bonus} bonus</span>}
          {lvl.domain > 0 && <span className="muted small" {...mathProps(`${levelLabel(sp.classId, lvl.level)}: spells a day`, lvl.slotsMath)}> · +{lvl.domain} domain</span>}
        </h4>
        <span className="small">
          {!cantrips && <Pips total={sp.spontaneous ? lvl.slots : lvl.prepared} filled={lvl.left} label={count} />} {shown}
        </span>
        {canEdit && sp.spontaneous && lvl.used > 0 && (
          <button
            type="button"
            className="link-button small"
            disabled={busy}
            onClick={() => act('/spell-slots', { method: 'PATCH', body: { classId: sp.classId, level: lvl.level, used: lvl.used - 1 } })}
          >
            Undo a cast
          </button>
        )}
      </div>
      {!lvl.castable && <p className="small muted">Your {sp.ability.toUpperCase()} is too low to cast spells of this level.</p>}
      {lvl.spells.length ? (
        <ul className="spell-list">
          {lvl.spells.map((s) => (
            <SpellLine key={s.id} s={s} sp={sp} lvl={lvl} ch={ch} party={party} rulesBase={rulesBase} act={act} busy={busy} editing={editing} />
          ))}
        </ul>
      ) : (
        <p className="small muted">
          {canEdit ? `No ${cantrips ? zeroLevelName(sp.classId).toLowerCase() : `${levelLabel(sp.classId, lvl.level)} spells`} yet. Add some with the button below.` : 'None yet.'}
        </p>
      )}
      {lvl.spirit && <SpiritMagic sp={sp} lvl={lvl} ch={ch} party={party} rulesBase={rulesBase} act={act} busy={busy} />}
    </div>
  );
}

/** A shaman's spirit magic at one spell level: one cast a day, of any spell her spirits grant, with nothing to prepare. */
function SpiritMagic({ sp, lvl, ch, party, rulesBase, act, busy }) {
  const { left, max, key, spells } = lvl.spirit;
  return (
    <div className="spirit-magic">
      <div className="spell-level-head">
        <h5>Spirit magic <span className="muted small">no need to prepare these</span></h5>
        <span className="small"><Pips total={max} filled={left} label={`${left} of ${max} left today`} /> {left} of {max} left today</span>
        {ch.canEdit && left < max && (
          <button type="button" className="link-button small" disabled={busy} onClick={() => act('/daily', { method: 'PATCH', body: { key, used: max - left - 1 } })}>Undo a cast</button>
        )}
      </div>
      {spells.length ? (
        <ul className="spell-list">
          {spells.map((s) => <SpiritSpell key={`${s.spellId}|${s.from}`} s={s} sp={sp} lvl={lvl} ch={ch} party={party} rulesBase={rulesBase} act={act} busy={busy} />)}
        </ul>
      ) : <p className="small muted">Pick a spirit under Change build to see the spells it grants.</p>}
    </div>
  );
}

/** One spell a spirit grants, with which spirit it comes from and its Cast button. */
function SpiritSpell({ s, sp, lvl, ch, party, rulesBase, act, busy }) {
  const [choosing, setChoosing] = useState(false);
  const others = s.effect && !s.effect.self ? party.filter((p) => p.id !== ch.id) : [];
  const canCast = lvl.castable && lvl.spirit.left > 0;
  const cast = (targetId) => {
    setChoosing(false);
    act('/spirit-magic', { body: { classId: sp.classId, level: lvl.level, spellId: s.spellId, ...(targetId && { targetId }) } });
  };
  return (
    <li className="spell-line">
      <div className="spell-main">
        <Link to={`${rulesBase}/entry/${s.spellId}`}>{s.name}</Link>
        {s.note && <span className="small"> ({s.note})</span>}
        {s.summary && <span className="muted small"> {s.summary}</span>}
        {s.save && <span className="small spell-save"> · {s.save}, <span {...mathProps(`${s.name}: save DC`, lvl.dcMath)}>DC {lvl.dc}</span></span>}
        <span className="muted small"> · from {s.from}</span>
      </div>
      {ch.canEdit && (
        <div className="spell-actions">
          <button type="button" className="button small" disabled={busy || !canCast} aria-label={`Cast ${s.name} with spirit magic`}
            title={canCast ? undefined : lvl.castable ? 'This level’s spirit magic is used up today' : 'Ability score too low for this spell level'}
            onClick={() => (others.length ? setChoosing(true) : cast(null))}>
            Cast
          </button>
        </div>
      )}
      {choosing && <TargetChooser self={ch.name} others={others} disabled={busy} onPick={cast} onCancel={() => setChoosing(false)} />}
    </li>
  );
}

/** One spell: its name, what it does, prepared copies and the Cast button. */
function SpellLine({ s, sp, lvl, ch, party, rulesBase, act, busy, editing }) {
  const [choosing, setChoosing] = useState(false);
  const cantrip = lvl.level === 0;
  const canCast = ch.canEdit && lvl.castable && (sp.spontaneous ? cantrip || lvl.left > 0 : s.prepared > 0 && (cantrip || s.cast < s.prepared));
  // Healing and buffs can go on someone else in the party, unless the spell only works on the caster.
  const others = s.effect && !s.effect.self ? party.filter((p) => p.id !== ch.id) : [];
  const cast = (targetId) => {
    setChoosing(false);
    act(`/spells/${s.id}/cast`, { body: targetId ? { targetId } : {} });
  };
  const ab = String(sp.ability || '');
  const why = !lvl.castable ? `Needs ${ab.charAt(0).toUpperCase()}${ab.slice(1)} ${10 + lvl.level} or more to cast` : sp.spontaneous ? 'No slots of this level left today' : s.prepared === 0 ? 'Prepare it first' : 'Every prepared copy is used up';
  return (
    <li className="spell-line">
      <div className="spell-main">
        <Link to={`${rulesBase}/entry/${s.spellId}`}>{s.name}</Link>
        {s.summary && <span className="muted small"> {s.summary}</span>}
        {/* The save and its DC, so the GM can be told without opening the spell. */}
        {s.save && <span className="small spell-save"> · {s.save}, <span {...mathProps(`${s.name}: save DC`, lvl.dcMath)}>DC {lvl.dc}</span></span>}
      </div>
      {ch.canEdit && (
        <div className="spell-actions">
          {!sp.spontaneous && (
            <span className="prepare" aria-label={`${s.name}: ${s.prepared} prepared`}>
              <button
                type="button"
                className="step"
                aria-label={`Prepare one fewer ${s.name}`}
                disabled={busy || s.prepared === 0}
                onClick={() => act(`/spells/${s.id}`, { method: 'PATCH', body: { prepared: s.prepared - 1 } })}
              >
                −
              </button>
              <span className="small" title={`${s.prepared} prepared today${s.cast ? `, ${s.cast} cast` : ''}`}>×{s.prepared}{!cantrip && s.cast > 0 ? ` (${s.cast} cast)` : ''}</span>
              <button
                type="button"
                className="step"
                aria-label={`Prepare another ${s.name}`}
                disabled={busy || lvl.prepared >= lvl.slots}
                title={lvl.prepared >= lvl.slots ? 'Every slot at this level is prepared' : undefined}
                onClick={() => act(`/spells/${s.id}`, { method: 'PATCH', body: { prepared: s.prepared + 1 } })}
              >
                +
              </button>
            </span>
          )}
          {!sp.spontaneous && !cantrip && s.cast > 0 && (
            <button
              type="button"
              className="link-button small"
              disabled={busy}
              onClick={() => act(`/spells/${s.id}`, { method: 'PATCH', body: { cast: s.cast - 1 } })}
            >
              Undo
            </button>
          )}
          <button
            type="button"
            className="button small"
            disabled={busy || !canCast}
            title={canCast ? undefined : why}
            onClick={() => (others.length ? setChoosing(true) : cast(null))}
          >
            Cast
          </button>
          {editing && (
            <button type="button" className="chip-x" aria-label={`Remove ${s.name}`} disabled={busy} onClick={() => act(`/spells/${s.id}`, { method: 'DELETE' })}>
              ×
            </button>
          )}
        </div>
      )}
      {choosing && <TargetChooser self={ch.name} others={others} disabled={busy} onPick={cast} onCancel={() => setChoosing(false)} />}
    </li>
  );
}

/** Search the class's spell list at one level and add spells to the sheet. */
function AddSpells({ sp, ch, act, busy, onDone }) {
  const levels = sp.levels.map((l) => l.level);
  const [level, setLevel] = useState(levels.find((l) => l > 0) ?? levels[0]);
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null);
  const [error, setError] = useState(null);
  const have = new Set(sp.levels.flatMap((l) => l.spells.map((s) => s.spellId)));

  // Waits for a pause in typing before searching.
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ classId: sp.classId, level: String(level), q });
        const res = await api(`/characters/${ch.id}/spell-choices?${params}`, { signal: controller.signal });
        setFound(res.spells);
        setError(null);
      } catch (err) {
        if (err.name !== 'AbortError') setError(err);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [ch.id, sp.classId, level, q]);

  return (
    <div className="add-spells">
      <h4>Add {sp.className.toLowerCase()} spells</h4>
      <div className="add-row">
        <select value={level} onChange={(e) => setLevel(Number(e.target.value))} aria-label="Spell level">
          {levels.map((l) => (
            <option key={l} value={l}>{levelLabel(sp.classId, l)}</option>
          ))}
        </select>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Like cure or fire" aria-label="Search spells by name" />
        <button type="button" className="button small" onClick={onDone}>
          Done
        </button>
      </div>
      {error && <p className="error-note" role="alert">{error.message}</p>}
      {/* How many match, and how many of them are on the sheet already. */}
      {found?.length > 0 && (
        <p className="small muted">{found.length === 500 ? 'The first 500' : found.length} {found.length === 1 ? 'spell' : 'spells'}{q.trim() ? ' match' : ''} · {found.filter((s) => have.has(s.id)).length} added</p>
      )}
      {found && (
        <ul className="spell-choices">
          {found.map((s) => (
            <li key={s.id}>
              <span>
                {s.name} {s.summary && <span className="muted small">{s.summary}</span>}
              </span>
              {have.has(s.id) ? (
                <span className="muted small">Added</span>
              ) : (
                <button type="button" className="button ghost small" disabled={busy} onClick={() => act('/spells', { body: { classId: sp.classId, spellId: s.id } })}>
                  Add
                </button>
              )}
            </li>
          ))}
          {!found.length && <li className="muted small">No {sp.className.toLowerCase()} spells match.</li>}
        </ul>
      )}
    </div>
  );
}
