import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorNote } from '../components/Loading.jsx';
import { CONDITIONS, CONDITION_NAMES } from '../../../shared/pf1e/conditions.js';
import { ruleProps } from '../rules/ruleRef.js';
import Concentration from './Concentration.jsx';
import { timeLeft } from '../../../shared/pf1e/words.js';

/**
 * The initiative order for one encounter. The GM can change everyone;
 * a player can change their own character's HP and conditions and end their own turn.
 * onChange gets each action's reply so the list updates straight away.
 */
export default function Tracker({ encounter, isGM, me, onChange, onRefresh }) {
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await action();
      // Like "Shaken on top of shaken makes it frightened."
      if (res?.message) setNotice(res.message);
      if (res?.encounter) onChange(res);
      else onRefresh?.();
    } catch (err) {
      setError(err);
      // Someone else may have changed the fight, so load the latest version.
      onRefresh?.();
    }
    setBusy(false);
  };

  const running = encounter.status === 'active';
  const current = encounter.combatants.find((c) => c.id === encounter.currentCombatantId);
  const myTurn = running && current?.ownerId === me.id;
  // Who goes after the current turn, in the same order Next turn uses.
  const order = encounter.combatants;
  const upNext = current && order.length > 1 ? order[(order.indexOf(current) + 1) % order.length] : null;
  const endTurn = () =>
    run(() => api(`/encounters/${encounter.id}/next-turn`, {
      method: 'POST',
      body: { expectCurrent: encounter.currentCombatantId },
    }));

  return (
    <div className="tracker">
      {running && (
        <div className={`round-banner ${myTurn ? 'my-turn' : ''}`} aria-live="polite">
          <span className="round">Round {encounter.round}</span>
          <span className="whose">
            {myTurn ? 'Your turn!' : current ? `${current.name}’s turn` : 'Waiting…'}
            {upNext && <span className="up-next">Up next: {upNext.ownerId === me.id && !isGM ? `you (${upNext.name})` : upNext.name}</span>}
          </span>
          {(isGM || myTurn) && (
            <button type="button" className="button" onClick={endTurn} disabled={busy}>
              {myTurn ? 'End my turn' : 'Next turn'}
            </button>
          )}
        </div>
      )}
      <ErrorNote error={error} />
      {notice && <p className="action-note" role="status">{notice}</p>}
      {encounter.combatants.length ? (
        <ol className="init-list">
          <li className="init-head" aria-hidden="true">
            <span className="init">Init</span>
          </li>
          {encounter.combatants.map((c) => (
            <CombatantRow
              key={c.id}
              c={c}
              campaignId={encounter.campaignId}
              isGM={isGM}
              mine={c.ownerId === me.id}
              acting={running && c.id === encounter.currentCombatantId}
              run={run}
            />
          ))}
        </ol>
      ) : (
        <p className="muted">Nobody in this fight yet.{isGM && encounter.status !== 'ended' && ' Drag monsters here from the list.'}</p>
      )}
    </div>
  );
}

function CombatantRow({ c, campaignId, isGM, mine, acting, run }) {
  const [amount, setAmount] = useState('');
  const [condition, setCondition] = useState({ name: '', other: false, rounds: '' });
  const [open, setOpen] = useState(false);
  const [concentrating, setConcentrating] = useState(false);
  const canEdit = isGM || mine;
  const typed = Number.parseInt(amount, 10) > 0;
  const numbers = c.hpCurrent !== null && c.hpCurrent !== undefined;
  const pct = numbers ? Math.max(0, Math.min(100, (c.hpCurrent / c.hpMax) * 100)) : 0;
  const down = numbers ? c.hpCurrent <= 0 : c.health === 'Down';

  // The GM changes HP on the tracker; a player changes it on their character, which updates the tracker too.
  const changeHp = (kind) => {
    const n = Number.parseInt(amount, 10);
    if (!(n > 0)) return;
    setAmount('');
    run(() =>
      isGM
        ? api(`/combatants/${c.id}`, { method: 'PATCH', body: { [kind]: n } })
        : api(`/characters/${c.characterId}/hp`, { method: 'PATCH', body: { [kind]: n } }));
  };

  const addCondition = (e) => {
    e.preventDefault();
    if (!condition.name.trim()) return;
    run(() => api(`/combatants/${c.id}/conditions`, {
      method: 'POST',
      body: { name: condition.name, rounds: condition.rounds || null },
    }));
    setCondition({ name: '', other: false, rounds: '' });
  };

  const remove = () =>
    window.confirm(`Remove ${c.name} from the fight?`) && run(() => api(`/combatants/${c.id}`, { method: 'DELETE' }));

  const setInitiative = (e) => {
    const n = Number(e.target.value);
    if (e.target.value !== '' && n !== c.initiative) {
      run(() => api(`/combatants/${c.id}`, { method: 'PATCH', body: { initiative: n } }));
    }
  };

  const classes = ['combatant', c.characterId ? 'pc' : 'monster', acting && 'acting', down && 'down', mine && 'mine'];
  return (
    <li className={classes.filter(Boolean).join(' ')} aria-current={acting ? 'true' : undefined}>
      <div className="combatant-main">
        {isGM ? (
          <input
            key={c.initiative}
            className="init-input"
            type="number"
            defaultValue={c.initiative ?? ''}
            placeholder="—"
            title="Initiative. Type over it to change it."
            aria-label={`Initiative for ${c.name}`}
            onBlur={setInitiative}
            onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
          />
        ) : (
          <span className="init" title="Initiative">{c.initiative ?? '—'}</span>
        )}
        <span className="combatant-name">
          {acting && <span className="turn-marker" aria-hidden="true">▶ </span>}
          {c.characterId ? <Link to={`/campaigns/${campaignId}/characters/${c.characterId}`}>{c.name}</Link> : <span {...ruleProps({ id: c.monsterId })}>{c.name}</span>}
          {c.owner && <span className="muted small combatant-owner">played by {c.owner}</span>}
          {c.caster && canEdit && (
            <button type="button" className="conc-button" onClick={() => setConcentrating(!concentrating)} aria-expanded={concentrating}
              title="Roll a concentration check" aria-label={`Roll a concentration check for ${c.name}`}>
              Concentration
            </button>
          )}
          {acting && <span className="visually-hidden"> (acting now)</span>}
        </span>
        <span className="combatant-hp">
          {numbers ? (
            <>
              <span className="hp-bar small" aria-hidden="true">
                <span className={`hp-fill ${pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''}`} style={{ width: `${pct}%` }} />
              </span>
              <span className="small">
                HP {c.hpCurrent}/{c.hpMax}
                {c.nonlethal > 0 && ` · ${c.nonlethal} nonlethal`}
                {c.armorClass !== null && ` · AC ${c.armorClass}`}
                {c.acWithConditions !== null && c.acWithConditions !== undefined && c.acWithConditions !== c.armorClass && (
                  <strong className="ac-now" title="AC with its conditions"> → {c.acWithConditions}</strong>
                )}
                {isGM && !c.characterId && c.hpHidden && <span className="muted" title="Players see how hurt it looks, not its numbers"> · hidden</span>}
              </span>
            </>
          ) : (
            <span className={`health health-${(c.health || '').replace(' ', '-').toLowerCase()}`}>{c.health}</span>
          )}
        </span>
        {canEdit ? (
          <button type="button" className="link-button small change-button" onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? 'Close' : 'Change'}
          </button>
        ) : (
          // Keeps the HP bars lined up with the rows that do have a Change button.
          <span className="change-button" aria-hidden="true" />
        )}
        {isGM && (
          <button type="button" className="remove-combatant" onClick={remove} title="Remove from the fight"
            aria-label={`Remove ${c.name} from the fight`}>
            ×
          </button>
        )}
      </div>

      {c.conditions.length + (c.effects?.length || 0) > 0 && (
        <div className="combatant-conditions">
          {/* Spells and potions on a character, counting down at the end of their turn. */}
          {(c.effects || []).map((f) => (
            <span className="chip effect-chip" key={`fx${f.id}`} title="A spell or potion working on them" {...ruleProps({ kind: 'spell', name: f.name })}>
              {f.name}
              {f.roundsLeft ? ` (${timeLeft(f.roundsLeft)})` : ''}
            </span>
          ))}
          {c.conditions.map((k) => (
            <span className="chip" key={k.id} title={CONDITIONS[k.name]?.note} {...ruleProps({ kind: 'condition', name: k.name })}>
              {k.name}
              {k.roundsRemaining ? ` (${k.roundsRemaining} ${k.roundsRemaining === 1 ? 'round' : 'rounds'})` : ''}
              {k.why && ` (${k.why})`}
              {canEdit && !k.why && (
                <button
                  type="button"
                  className="chip-x"
                  aria-label={`Remove ${k.name} from ${c.name}`}
                  onClick={() => run(() => api(c.characterId ? `/characters/${c.characterId}/conditions/${k.id}` : `/conditions/${k.id}`, { method: 'DELETE' }))}
                >
                  ×
                </button>
              )}
            </span>
          ))}
          {c.conditionEffects && <span className="muted small condition-sum">{c.conditionEffects}</span>}
        </div>
      )}

      {concentrating && <Concentration combatant={c} onClose={() => setConcentrating(false)} />}

      {open && canEdit && (
        // Escape closes the panel; it opens with the cursor in Amount, ready for the damage.
        <div className="combatant-edit" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
          <div className="edit-row">
            <label className="inline-label">
              Amount
              <input
                autoFocus
                type="number"
                min="1"
                inputMode="numeric"
                className="score-input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <button type="button" className="button small" onClick={() => changeHp('damage')} disabled={!typed}>Damage</button>
            <button type="button" className="button small ghost" onClick={() => changeHp('heal')} disabled={!typed}>Heal</button>
            <button type="button" className="button small ghost" onClick={() => changeHp('nonlethal')} disabled={!typed}>Nonlethal</button>
          </div>
          <form className="edit-row" onSubmit={addCondition}>
            <label className="inline-label">
              Condition
              <select value={condition.other ? 'other' : condition.name}
                onChange={(e) => setCondition({ ...condition, other: e.target.value === 'other', name: e.target.value === 'other' ? '' : e.target.value })}>
                <option value="">Choose…</option>
                {CONDITION_NAMES.map((n) => <option key={n} value={n}>{n[0].toUpperCase() + n.slice(1)}</option>)}
                <option value="other">Something else…</option>
              </select>
            </label>
            {condition.other && (
              <input value={condition.name} onChange={(e) => setCondition({ ...condition, name: e.target.value })} maxLength={40}
                placeholder="Like Cursed" aria-label="Condition name" className="custom-condition" />
            )}
            <label className="inline-label">
              Rounds
              <input
                type="number"
                min="1"
                max="1000"
                className="score-input"
                placeholder="—"
                value={condition.rounds}
                onChange={(e) => setCondition({ ...condition, rounds: e.target.value })}
              />
            </label>
            <button className="button small ghost" disabled={!condition.name.trim()}>Add</button>
            <span className="muted small">Leave rounds blank to keep it on until it’s taken off.</span>
          </form>
          {isGM && (
            <div className="edit-row">
              {!c.characterId && (
                <label className="inline-label">
                  <input
                    type="checkbox"
                    checked={c.hpHidden}
                    onChange={(e) => run(() => api(`/combatants/${c.id}`, { method: 'PATCH', body: { hpHidden: e.target.checked } }))}
                  />
                  Hide HP from players
                </label>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}
