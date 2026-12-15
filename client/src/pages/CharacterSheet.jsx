import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api, saveCharacterRulesAhead } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import DiceTray from '../components/DiceTray.jsx';
import { parseDice, threatRange } from '../../../shared/pf1e/dice.js';

const ABILITY_NAMES = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};
const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
const d20 = (modifier) => ({ count: 1, sides: 20, modifier });

/** The one-tap rolls for this character, with its own bonuses already added. */
function quickRollsFor(s) {
  return [
    {
      title: 'Combat and saves',
      rolls: [
        { label: 'Initiative', dice: d20(s.initiative) },
        { label: 'Fort save', dice: d20(s.saves.fortitude) },
        { label: 'Ref save', dice: d20(s.saves.reflex) },
        { label: 'Will save', dice: d20(s.saves.will) },
        { label: 'CMB', dice: d20(s.cmb) },
      ],
    },
    {
      title: 'Attacks',
      // Each weapon gets an attack roll, and a damage roll when its damage is plain dice.
      rolls: s.attacks.flatMap((a) => {
        const damage = parseDice(a.damage);
        return [
          { label: `${a.name} attack`, dice: d20(a.bonus), critFrom: threatRange(a.crit) },
          ...(damage ? [{ label: `${a.name} damage`, dice: damage }] : []),
        ];
      }),
    },
  ];
}

/** Ability checks and every skill the character can use, for the drop-down. */
function pickRollsFor(s) {
  return [
    ...Object.entries(s.abilities).map(([ab, a]) => ({ label: `${ABILITY_NAMES[ab]} check`, dice: d20(a.mod) })),
    ...s.skills.filter((k) => k.usable).map((k) => ({ label: k.name, dice: d20(k.total) })),
  ];
}

/** A character sheet. Everyone in the campaign can see it; the owner and the GM can change it. */
export default function CharacterSheet() {
  const { id: campaignId, characterId: id } = useParams();
  const { data, error, loading, reload, setData } = useApi(`/characters/${id}`);
  const [actionError, setActionError] = useState(null);
  const navigate = useNavigate();
  const character = data?.character;

  // Save the rules this character uses, so their class, race and feats open even without a connection.
  useEffect(() => {
    if (character) saveCharacterRulesAhead(character);
  }, [character]);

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
  // An old /characters/:id link: move to the address inside the campaign, so the tabs show.
  if (!campaignId) return <Navigate to={`/campaigns/${ch.campaignId}/characters/${ch.id}`} replace />;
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
      navigate(`/campaigns/${ch.campaignId}/party`);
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
          <Link to={`/campaigns/${ch.campaignId}/party`}>Back to the party</Link>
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
              <Stat label="Speed" value={`${s.speed} ft`} sub={s.otherSpeeds.join(', ') || undefined} />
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

          <DiceTray title="Quick rolls" quickRolls={quickRollsFor(s)} pickRolls={pickRollsFor(s)} />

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
                    <td>{a.attacks}</td>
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
                <li key={`${f.id}|${f.choice}`}>
                  <Link to={`/rules/entry/${f.id}`}>{f.name}</Link>
                  {f.choice && ` (${f.choice})`}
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

          <Defenses defenses={s.defenses} />
          <Situational notes={s.situational} />
          <Spells spells={s.spells} classes={ch.classes} />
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

/** Spell resistance and energy resistance, if the character has any. */
function Defenses({ defenses }) {
  if (!defenses.spellResistance && !defenses.resist) return null;
  return (
    <section>
      <h2>Defenses</h2>
      <dl className="stat-block">
        {defenses.spellResistance && (
          <div>
            <dt>Spell resistance</dt>
            <dd>{defenses.spellResistance}</dd>
          </div>
        )}
        {defenses.resist && (
          <div>
            <dt>Resistance</dt>
            <dd>{defenses.resist}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

const SITUATIONAL_GROUPS = [
  ['attack', 'Attacks'],
  ['ac', 'Armor class'],
  ['cmd', 'Combat maneuvers'],
  ['saves', 'Saving throws'],
  ['skills', 'Skills'],
  ['speed', 'Speed'],
  ['other', 'Other'],
];

/** Bonuses that only apply sometimes, so they aren't added into the numbers above. */
function Situational({ notes }) {
  if (!notes.length) return null;
  return (
    <section className="situational">
      <h2>Situational bonuses</h2>
      <p className="muted small">These only apply sometimes, so they aren’t added into the numbers above.</p>
      {SITUATIONAL_GROUPS.filter(([key]) => notes.some((n) => n.target === key)).map(([key, label]) => (
        <div key={key}>
          <h3>{label}</h3>
          <ul>
            {notes.filter((n) => n.target === key).map((n) => (
              <li key={n.text}>
                {n.text} <span className="muted small">({n.source})</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

const ordinal = (n) => (n === 0 ? '0' : n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

/** Spells per day, save DCs and concentration for each spellcasting class. */
function Spells({ spells, classes }) {
  if (!spells.length) return null;
  return (
    <section className="spells">
      <h2>Spells</h2>
      {spells.map((sp) => {
        const classId = classes.find((c) => c.name === sp.className)?.id;
        return (
          <div key={sp.className}>
            <h3>
              {sp.className} <span className="muted small">caster level {sp.casterLevel} · concentration {signed(sp.concentration)} · {sp.ability.toUpperCase()}</span>
            </h3>
            {sp.noTable ? (
              <p className="muted">
                Save DC is {sp.dcBase} + the spell’s level. Spells per day are in the{' '}
                {classId ? <Link to={`/rules/entry/${classId}`}>{sp.className} class table</Link> : 'class table'}.
              </p>
            ) : sp.levels.length === 0 ? (
              <p className="muted">No spells at this level yet.</p>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Spell level</th>
                    <th>Per day</th>
                    <th>Save DC</th>
                  </tr>
                </thead>
                <tbody>
                  {sp.levels.map((l) => (
                    <tr key={l.level} className={l.castable ? '' : 'unusable'}>
                      <td>{ordinal(l.level)}</td>
                      <td>
                        {l.level === 0 ? (l.perDay || 'at will') : l.perDay}
                        {l.bonus > 0 && <span className="muted small"> (+{l.bonus} bonus)</span>}
                        {l.domain > 0 && <span className="muted small"> + {l.domain} domain</span>}
                        {!l.castable && <span className="muted small" title="Your score is too low to cast spells of this level"> (score too low)</span>}
                      </td>
                      <td>{l.dc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
    </section>
  );
}
