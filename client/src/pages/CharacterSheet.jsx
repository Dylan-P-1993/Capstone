import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useRulesBase } from '../hooks/useRulesBase.js';
import { Spread } from '../components/Book.jsx';
import { characterPath, homeFor } from '../paths.js';
import { api, saveCharacterRulesAhead } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { usePoll } from '../hooks/usePoll.js';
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
const byName = (a, b) => a.name.localeCompare(b.name);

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
        // Surge is rolled after a d20 roll and added to it; it costs one use of mythic power.
        ...(s.mythic ? [{ label: 'Surge', dice: parseDice(s.mythic.surge) }] : []),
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
  const rulesBase = useRulesBase();
  const { user } = useAuth();
  const character = data?.character;

  // Save the rules this character uses, so their class, race and feats open even without a connection.
  useEffect(() => {
    if (character) saveCharacterRulesAhead(character);
  }, [character]);
  // The browser tab shows whose sheet this is.
  const sheetName = character?.name;
  useEffect(() => {
    if (sheetName) document.title = `${sheetName} · Grimoire`;
  }, [sheetName]);

  if (loading) return <Loading />;
  if (error) {
    return (
      <Spread
        left={
          <>
            <ErrorNote error={error} onRetry={error.status === 404 ? undefined : reload} />
            <p>
              <Link to={homeFor(user)}>Back to your book</Link>
            </p>
          </>
        }
        right={null}
      />
    );
  }

  const ch = data.character;
  // If the character lives in a different book than this address, open it there.
  if ((campaignId ? Number(campaignId) : null) !== ch.campaignId) return <Navigate to={characterPath(ch)} replace />;
  const s = ch.sheet;
  const back = ch.campaignId ? { to: `/campaigns/${ch.campaignId}/party`, label: 'Back to the party' } : { to: '/play', label: 'All your characters' };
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
      const { character: changed } = await api(`/characters/${ch.id}`, { method: 'PATCH', body: { [ab]: Number(value) } });
      setData(() => ({ character: changed }));
    });
  const deleteCharacter = () => {
    if (!window.confirm(`Delete ${ch.name}? This can’t be undone.`)) return;
    run(async () => {
      await api(`/characters/${ch.id}`, { method: 'DELETE' });
      navigate(back.to, { state: { notice: `${ch.name} was deleted.` } });
    });
  };
  const setMythicPower = (used) =>
    run(async () => {
      const { mythic } = await api(`/characters/${ch.id}/mythic-power`, { method: 'PATCH', body: { used } });
      update({ sheet: { ...s, mythic: { ...s.mythic, powerUsed: mythic.powerUsed } } });
    });
  const changeHp = (body) =>
    run(async () => {
      const { hp } = await api(`/characters/${ch.id}/hp`, { method: 'PATCH', body });
      update({ sheet: { ...s, hp } });
    });

  const left = (
    <article className="sheet" aria-labelledby="sheet-name">
      <p className="eyebrow">
        <Link to={back.to}>{back.label}</Link>
      </p>
      <header className="sheet-header">
        <div>
          <h1 className="sheet-name" id="sheet-name">{ch.name}</h1>
          <p className="muted">
            {s.race} {ch.classes.map((c) => `${c.name} ${c.levels}`).join(' / ')}
            {ch.alignment && ` · ${ch.alignment}`}
            {s.mythic && ` · ${s.mythic.pathName} tier ${s.mythic.tier}`} · played by {ch.userId === user.id ? 'you' : ch.owner}
          </p>
        </div>
        <div className="sheet-corner">
          <LevelCorner ch={ch} />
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
        </div>
      </header>
      {ch.canEdit && !ch.statsLocked && (
        <div className="unlocked-bar small">
          <span>Unlocked: you can change the ability scores below.</span>
          <Link to={`${characterPath(ch)}/edit`} className="button small">
            Change build
          </Link>
          <button type="button" className="button ghost small" onClick={deleteCharacter}>
            Delete character
          </button>
        </div>
      )}
      <ErrorNote error={actionError} />
      {/* On a phone the dice come after the long skill list, so this jumps straight to them. */}
      <a href="#quick-rolls" className="jump-link small">Jump to quick rolls ↓</a>
      {s.warnings.length > 0 && (
        <ul className="warnings">
          {s.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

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
                onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
              />
            ) : (
              <span className="score">{a.score}</span>
            )}
            <span className="mod">{signed(a.mod)}</span>
          </div>
        ))}
      </section>

      <section className="vitals" aria-label="Health and defenses">
        <HpBox hp={s.hp} canEdit={ch.canEdit} onChange={changeHp} deadAt={s.mythic ? s.mythic.deadAt : -s.abilities.con.score} hardToKill={Boolean(s.mythic)} />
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
      <Defenses defenses={s.defenses} />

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
        <p className="small muted skills-key"><span className="class-skill" aria-hidden="true">●</span> class skill · — needs at least one rank</p>
      </section>
    </article>
  );

  // Weapons are listed under Attacks, so Gear shows everything else.
  const gear = ch.items.filter((i) => i.category !== 'weapon').sort(byName);
  const feats = [...ch.feats].sort(byName);
  const right = (
    <div className="sheet">
      <div id="quick-rolls">
        <DiceTray title="Quick rolls" quickRolls={quickRollsFor(s)} pickRolls={pickRollsFor(s)} />
      </div>
      {s.mythic && (
        <Mythic mythic={s.mythic} names={ch.mythicNames || {}} canEdit={ch.canEdit} onPower={setMythicPower} rulesBase={rulesBase} />
      )}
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
                  {ch.canEdit && ' To add some, unlock the sheet and choose Change build.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <section>
        <h2>Feats</h2>
        <ul className="feat-list">
          {feats.map((f) => (
            <li key={`${f.id}|${f.choice}`}>
              <Link to={`${rulesBase}/entry/${f.id}`}>{f.name}</Link>
              {f.choice && ` (${f.choice})`}
            </li>
          ))}
        </ul>
        {!ch.feats.length && <p className="muted">No feats chosen.</p>}
        <h2 className="space-above-small">Gear</h2>
        {gear.length ? (
          <ul className="feat-list">
            {gear.map((i) => (
              <li key={i.id}>{i.name}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">No armor or other gear yet.</p>
        )}
      </section>
      <Situational notes={s.situational} />
      <Spells spells={s.spells} classes={ch.classes} rulesBase={rulesBase} />
      {ch.viewerRole !== 'gm' && ch.canEdit && <CampaignPlace character={ch} onMoved={(moved) => setData(() => ({ character: moved }))} />}
    </div>
  );

  return <Spread className="sheet-spread" left={left} right={right} />;
}

/** Old /characters/:id addresses: finds which book the character is in and opens it there. */
export function CharacterRedirect({ edit = false }) {
  const { characterId } = useParams();
  const { data, error, loading } = useApi(`/characters/${characterId}`);
  if (loading) return <Loading />;
  if (error) return <div className="loose-page"><ErrorNote error={error} /></div>;
  return <Navigate to={`${characterPath(data.character)}${edit ? '/edit' : ''}`} replace />;
}

/** Which campaign the character plays in, and a way for its player to move it in or out. */
function CampaignPlace({ character, onMoved }) {
  const navigate = useNavigate();
  // Inside a campaign's book, the book knows the campaign's name.
  const campaignName = useOutletContext()?.campaign?.name;
  const campaigns = useApi(character.campaignId ? null : '/campaigns');
  const [target, setTarget] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const playable = (campaigns.data?.campaigns || []).filter((c) => c.role === 'player');

  const move = async (campaignId) => {
    setBusy(true);
    setError(null);
    try {
      const { character: moved } = await api(`/characters/${character.id}/campaign`, { method: 'PATCH', body: { campaignId } });
      onMoved(moved);
      navigate(characterPath(moved), { replace: true });
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  return (
    <section className="campaign-place">
      <h2>Campaign</h2>
      {character.campaignId ? (
        <>
          <p className="muted">
            {character.name} plays in {campaignName ? <strong>{campaignName}</strong> : 'this campaign'}.
          </p>
          <button
            type="button"
            className="button ghost small"
            disabled={busy}
            onClick={() =>
              window.confirm(`Take ${character.name} out of this campaign? They’ll leave any fight they’re in.`) && move(null)
            }
          >
            Take out of the campaign
          </button>
        </>
      ) : playable.length ? (
        <div className="add-row">
          <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Campaign to bring this character into">
            <option value="">Choose a campaign…</option>
            {playable.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="button" className="button small" disabled={!target || busy} onClick={() => move(Number(target))}>
            Bring into campaign
          </button>
        </div>
      ) : (
        campaigns.data && (
          <p className="muted small">
            Not in a campaign yet. <Link to="/play/campaigns">Join one</Link> with your GM’s invite code to bring this
            character along.
          </p>
        )
      )}
      <ErrorNote error={error} />
    </section>
  );
}


/**
 * The top corner of the sheet: XP toward the next level in an XP game, and the Level up button when leveling is allowed.
 * Checked every few seconds, so XP and levels the GM hands out show up without reloading.
 */
function LevelCorner({ ch }) {
  const live = usePoll(`/characters/${ch.id}/progress`, 5000);
  const p = live.data?.progress || ch.progress;
  if (!p) return null;
  const span = p.xpGame && p.nextXp ? p.nextXp - p.levelXp : 0;
  const pct = span ? Math.min(100, Math.max(0, ((p.xp - p.levelXp) / span) * 100)) : 100;
  return (
    <div className="level-corner">
      {p.xpGame && (
        <div className="xp" aria-live="polite">
          <span className="xp-total">{p.xp.toLocaleString('en-US')} XP</span>
          {p.nextXp && <span className="muted small"> / {p.nextXp.toLocaleString('en-US')} for level {p.level + 1}</span>}
          {p.nextXp > p.xp && <span className="muted small xp-to-go">{(p.nextXp - p.xp).toLocaleString('en-US')} XP to go</span>}
          <span className="xp-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
        </div>
      )}
      {ch.canEdit && (p.canLevelUp ? (
        <Link to={`${characterPath(ch)}/level-up`} className="button level-up-link">
          Level up{p.levelsReady > 0 ? ' (from your GM)' : ''}
        </Link>
      ) : (
        ch.campaignId && <p className="small muted level-reason">{p.reason}</p>
      ))}
    </div>
  );
}

/** The mythic block: path and tier, a mythic power tracker, and what each tier gives. */
function Mythic({ mythic: m, names, canEdit, onPower, rulesBase }) {
  const left = m.powerMax - m.powerUsed;
  const link = (id) => <Link to={`${rulesBase}/entry/${id}`}>{names[id] || id.split('/').pop().replace(/-/g, ' ')}</Link>;
  return (
    <section className="mythic-block" aria-labelledby="mythic-heading">
      <h2 id="mythic-heading">
        Mythic <span className="mythic-tier">{m.pathName} · tier {m.tier}</span>
      </h2>

      <div className="mythic-power">
        <div>
          <span className="power-left">{left}</span> <span className="muted">/ {m.powerMax} mythic power left today</span>
          <span className="power-pips" aria-hidden="true">
            {Array.from({ length: m.powerMax }, (_, i) => <span key={i} className={i < left ? 'pip full' : 'pip'} />)}
          </span>
        </div>
        {canEdit && (
          <div className="add-row">
            <button type="button" className="button small" disabled={left === 0} onClick={() => onPower(m.powerUsed + 1)}>
              Spend one
            </button>
            <button type="button" className="button ghost small" disabled={m.powerUsed === 0} onClick={() => onPower(m.powerUsed - 1)}>
              Undo
            </button>
            <button type="button" className="button ghost small" disabled={m.powerUsed === 0} onClick={() => onPower(0)}>
              New day
            </button>
          </div>
        )}
      </div>

      <dl className="stat-row">
        <Stat label="Surge" value={m.surge} />
        <Stat label="Path HP" value={`+${m.hpFromTiers}`} />
        {m.initiativeBonus > 0 && <Stat label="Init bonus" value={`+${m.initiativeBonus}`} />}
        <Stat label="Dies at" value={signed(m.deadAt)} sub="Hard to Kill" />
      </dl>
      <p className="small muted">
        Tiers gained at level {m.tierLevels.join(', ')}.
        {m.boosts.length > 0 && ` Ability increases: ${m.boosts.map((ab) => `+2 ${ab.toUpperCase()}`).join(', ')}.`}
        {' '}Mythic feats: {m.featSlots} extra feat slot{m.featSlots === 1 ? '' : 's'}.
      </p>

      <h3>{m.pathName} path</h3>
      <ul className="mythic-list">
        <li>{link(m.feature)} <span className="muted small">(1st-tier feature)</span></li>
        {m.abilities.map((id, i) => (
          <li key={`${id}|${i}`}>{link(id)} <span className="muted small">(tier {i + 1})</span></li>
        ))}
        {m.capstone && <li>{link(m.capstone.id)} <span className="muted small">(10th-tier capstone)</span></li>}
      </ul>

      <h3>Every mythic hero</h3>
      <ul className="mythic-list">
        {m.base.map((b) => (
          <li key={b.id}>
            {link(b.id)}: <span className="small">{b.text}</span>
          </li>
        ))}
      </ul>
    </section>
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
function HpBox({ hp, canEdit, onChange, deadAt, hardToKill }) {
  const [amount, setAmount] = useState('');
  // A max of 0 would divide by zero, so the bar just shows empty.
  const pct = hp.max > 0 ? Math.max(0, Math.min(100, (hp.current / hp.max) * 100)) : 0;
  const typed = Number.parseInt(amount, 10) >= 0;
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
      {hp.current <= 0 && (
        <p className="dying">
          {hp.current <= deadAt ? 'Dead' : hp.current === 0 ? 'Disabled' : hardToKill ? 'Dying, but stable (Hard to Kill)' : 'Dying'}
          {hp.current > deadAt && <span className="small"> · dies at {signed(deadAt)} HP</span>}
        </p>
      )}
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
          <button type="button" className="button small" onClick={() => apply('damage')} disabled={!typed}>
            Damage
          </button>
          <button type="button" className="button small" onClick={() => apply('heal')} disabled={!typed}>
            Heal
          </button>
          <button type="button" className="button small ghost" onClick={() => apply('hpTemp', 0)} disabled={!typed}>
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

const ordinal = (n) => (n === 0 ? '0 (cantrips)' : n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

/** Spells per day, save DCs and concentration for each spellcasting class. */
function Spells({ spells, classes, rulesBase }) {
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
                {classId ? <Link to={`${rulesBase}/entry/${classId}`}>{sp.className} class table</Link> : 'class table'}.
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
