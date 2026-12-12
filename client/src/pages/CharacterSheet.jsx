import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';

const ABILITY_NAMES = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};
const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** A character sheet. Everyone in the campaign can see it; the owner and the GM can change it. */
export default function CharacterSheet() {
  const { id } = useParams();
  const { data, error, loading, reload, setData } = useApi(`/characters/${id}`);
  const [actionError, setActionError] = useState(null);
  const navigate = useNavigate();

  if (loading) return <Loading />;
  if (error) {
    return (
      <div className="book">
        <div className="page">
          <ErrorNote error={error} onRetry={error.status === 404 ? undefined : reload} />
          <p>
            <Link to="/campaigns">Back to your campaigns</Link>
          </p>
        </div>
      </div>
    );
  }

  const ch = data.character;
  const s = ch.sheet;
  const update = (changes) => setData((d) => ({ character: { ...d.character, ...changes } }));
  const run = async (fn) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(err);
    }
  };

  const toggleLock = () =>
    run(async () => {
      const { statsLocked } = await api(`/characters/${ch.id}/lock`, {
        method: 'PATCH',
        body: { locked: !ch.statsLocked },
      });
      update({ statsLocked });
    });
  const setScore = (ab, value) =>
    run(async () => {
      const { character } = await api(`/characters/${ch.id}`, { method: 'PATCH', body: { [ab]: Number(value) } });
      setData(() => ({ character }));
    });
  const deleteCharacter = () => {
    if (!window.confirm(`Delete ${ch.name}? This can’t be undone.`)) return;
    run(async () => {
      await api(`/characters/${ch.id}`, { method: 'DELETE' });
      navigate(`/campaigns/${ch.campaignId}`);
    });
  };
  const changeHp = (body) =>
    run(async () => {
      const { hp } = await api(`/characters/${ch.id}/hp`, { method: 'PATCH', body });
      update({ sheet: { ...s, hp } });
    });

  return (
    <div className="book">
      <article className="page sheet">
        <p className="eyebrow">
          <Link to={`/campaigns/${ch.campaignId}`}>Back to the campaign</Link>
        </p>
        <header className="sheet-header">
          <div>
            <h1 className="sheet-name">{ch.name}</h1>
            <p className="muted">
              {s.race} {ch.classes.map((c) => `${c.name} ${c.levels}`).join(' / ')}
              {ch.alignment && ` · ${ch.alignment}`} · played by {ch.owner}
            </p>
          </div>
          {ch.canEdit && (
            <button
              type="button"
              className={`lock ${ch.statsLocked ? 'locked' : 'unlocked'}`}
              onClick={toggleLock}
              aria-pressed={ch.statsLocked}
              title={ch.statsLocked ? 'Unlock to edit ability scores' : 'Lock so they can’t be changed by accident'}
            >
              {ch.statsLocked ? '🔒 Stats locked' : '🔓 Editing stats'}
            </button>
          )}
        </header>
        {ch.canEdit && !ch.statsLocked && (
          <div className="unlocked-bar small">
            <span>Unlocked: you can change the ability scores below.</span>
            <Link to={`/characters/${ch.id}/edit`} className="button small">
              Change build
            </Link>
            <button type="button" className="button ghost small" onClick={deleteCharacter}>
              Delete character
            </button>
          </div>
        )}
        <ErrorNote error={actionError} />
        {s.warnings.length > 0 && (
          <ul className="warnings">
            {s.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}

        <div className="sheet-grid">
          <section className="abilities" aria-label="Ability scores">
            {Object.entries(s.abilities).map(([ab, a]) => (
              <div className="ability" key={ab}>
                <abbr title={ABILITY_NAMES[ab]}>{ab.toUpperCase()}</abbr>
                {ch.canEdit && !ch.statsLocked ? (
                  <input
                    type="number"
                    min="1"
                    max="40"
                    defaultValue={a.base}
                    aria-label={`${ABILITY_NAMES[ab]} (before racial bonus)`}
                    onBlur={(e) => Number(e.target.value) !== a.base && setScore(ab, e.target.value)}
                  />
                ) : (
                  <span className="score">{a.score}</span>
                )}
                <span className="mod">{signed(a.mod)}</span>
              </div>
            ))}
          </section>

          <section className="vitals">
            <HpBox hp={s.hp} canEdit={ch.canEdit} onChange={changeHp} />
            <dl className="stat-row">
              <Stat label="AC" value={s.ac.total} sub={`touch ${s.ac.touch} · flat ${s.ac.flatFooted}`} />
              <Stat label="Init" value={signed(s.initiative)} />
              <Stat label="BAB" value={signed(s.bab)} />
              <Stat label="CMB" value={signed(s.cmb)} sub={`CMD ${s.cmd}`} />
              <Stat label="Speed" value={`${s.speed} ft`} />
            </dl>
            <dl className="stat-row">
              <Stat label="Fort" value={signed(s.saves.fortitude)} />
              <Stat label="Ref" value={signed(s.saves.reflex)} />
              <Stat label="Will" value={signed(s.saves.will)} />
            </dl>
            {s.conditions.length > 0 && (
              <p className="conditions">
                Conditions:{' '}
                {s.conditions.map((c) => (
                  <span className="chip" key={c}>
                    {c}
                  </span>
                ))}
              </p>
            )}
          </section>

          <section>
            <h2>Attacks</h2>
            <table className="table">
              <thead>
                <tr>
                  <th>Weapon</th>
                  <th>Attack</th>
                  <th>Damage</th>
                  <th>Critical</th>
                </tr>
              </thead>
              <tbody>
                {s.attacks.map((a) => (
                  <tr key={a.name}>
                    <td>{a.name}</td>
                    <td>{signed(a.bonus)}</td>
                    <td>{a.damage ?? '—'}</td>
                    <td>{a.crit ?? '—'}</td>
                  </tr>
                ))}
                {!s.attacks.length && (
                  <tr>
                    <td colSpan="4" className="muted">
                      No weapons equipped.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <h2>Feats</h2>
            <ul className="feat-list">
              {ch.feats.map((f) => (
                <li key={f.id}>
                  <Link to={`/rules/entry/${f.id}`}>{f.name}</Link>
                </li>
              ))}
            </ul>
            <h2>Gear</h2>
            <ul className="feat-list">
              {ch.items
                .filter((i) => i.category !== 'weapon')
                .map((i) => (
                  <li key={i.id}>{i.name}</li>
                ))}
            </ul>
          </section>

          <section>
            <h2>
              Skills{' '}
              <span className="muted small">
                ({s.skillRanks.spent} of {s.skillRanks.available} ranks)
              </span>
            </h2>
            <table className="table skills">
              <thead>
                <tr>
                  <th>Skill</th>
                  <th>Total</th>
                  <th>Ranks</th>
                </tr>
              </thead>
              <tbody>
                {s.skills.map((k) => (
                  <tr key={k.name} className={k.usable ? '' : 'unusable'}>
                    <td>
                      {k.classSkill && (
                        <span className="class-skill" title="Class skill">
                          ●
                        </span>
                      )}{' '}
                      {k.name} <span className="muted small">{k.ability}</span>
                    </td>
                    <td>{k.usable ? signed(k.total) : <span title="Needs at least one rank">—</span>}</td>
                    <td>{k.ranks || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </article>
    </div>
  );
}

/** One labeled number, like AC or Init. */
function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        {value}
        {sub && <small>{sub}</small>}
      </dd>
    </div>
  );
}

/** Current HP with a health bar, and damage, heal and temporary HP buttons for whoever can edit. */
function HpBox({ hp, canEdit, onChange }) {
  const [amount, setAmount] = useState('');
  const pct = Math.max(0, Math.min(100, (hp.current / hp.max) * 100));
  const apply = (kind, min = 1) => {
    const n = Number.parseInt(amount, 10);
    if (Number.isNaN(n) || n < min) return;
    onChange({ [kind]: n });
    setAmount('');
  };
  return (
    <div className="hp-box">
      <div className="hp-numbers">
        <span className="hp-current">{hp.current}</span>
        <span className="muted">/ {hp.max} HP</span>
        {hp.temp > 0 && <span className="chip">+{hp.temp} temp</span>}
      </div>
      <div
        className="hp-bar"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={hp.max}
        aria-valuenow={hp.current}
        aria-label="Hit points"
      >
        <div className={`hp-fill ${pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      {hp.current <= 0 && <p className="dying">{hp.current === 0 ? 'Disabled' : 'Dying'}</p>}
      {canEdit && (
        <div className="hp-controls">
          <input
            type="number"
            min="0"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            aria-label="Amount of damage or healing"
          />
          <button type="button" className="button small" onClick={() => apply('damage')}>
            Damage
          </button>
          <button type="button" className="button small" onClick={() => apply('heal')}>
            Heal
          </button>
          <button type="button" className="button small ghost" onClick={() => apply('hpTemp', 0)}>
            Set temp
          </button>
        </div>
      )}
    </div>
  );
}
