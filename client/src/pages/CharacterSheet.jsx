import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useRulesBase } from '../hooks/useRulesBase.js';
import { Spread } from '../components/Book.jsx';
import { characterPath, homeFor } from '../paths.js';
import { api, saveCharacterRulesAhead } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { usePoll } from '../hooks/usePoll.js';
import { ruleProps } from '../rules/ruleRef.js';
import { mathProps } from '../sheet/math.js';
import { Listed } from '../sheet/parts.jsx';
import Conditions from '../sheet/Conditions.jsx';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import DiceTray from '../components/DiceTray.jsx';
import { parseDice, threatRange } from '../../../shared/pf1e/dice.js';
import Spellbook from '../sheet/Spellbook.jsx';
import Inventory from '../sheet/Inventory.jsx';
import GearSlots from '../sheet/GearSlots.jsx';
import ActiveEffects from '../sheet/ActiveEffects.jsx';
import CustomTraits, { AddTraitLink } from '../sheet/CustomTraits.jsx';
import Actions from '../sheet/Actions.jsx';
import DailyUses from '../sheet/DailyUses.jsx';
import Skills from '../sheet/Skills.jsx';
import Companions from '../sheet/Companions.jsx';
import Identity from '../sheet/Identity.jsx';
import { npcSummary } from '../../../shared/pf1e/npc.js';
import { shownMath } from '../../../shared/pf1e/sheetMath.js';
import { talentStats } from '../../../shared/pf1e/words.js';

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
  const m = s.math || {};
  return [
    {
      title: 'Combat and saves',
      rolls: [
        { label: 'Initiative', dice: d20(s.initiative), math: m.initiative },
        { label: 'Fort save', dice: d20(s.saves.fortitude), math: m.saves?.fortitude },
        { label: 'Ref save', dice: d20(s.saves.reflex), math: m.saves?.reflex },
        { label: 'Will save', dice: d20(s.saves.will), math: m.saves?.will },
        { label: 'CMB', dice: d20(s.cmb), math: m.cmb },
        // Casters roll concentration often (casting defensively, or hurt while casting), and a caster level check
        // against spell resistance or to dispel. One of each per casting class.
        ...(s.spells || []).filter((sp) => !sp.noTable && sp.levels.length > 0).flatMap((sp) => {
          const who = s.spells.length > 1 ? `${sp.className} ` : '';
          return [
            { label: `${who}${who ? 'concentration' : 'Concentration'}`, dice: d20(sp.concentration), math: sp.math?.concentration },
            { label: `${who}${who ? 'caster level' : 'Caster level'}`, dice: d20(sp.casterLevel), math: sp.math?.casterLevel },
          ];
        }),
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
          { label: `${a.name} attack`, dice: d20(a.bonus), critFrom: threatRange(a.crit), math: a.math?.attack },
          ...(damage ? [{ label: `${a.name} damage`, dice: damage, math: a.math?.damage }] : []),
        ];
      }),
    },
  ];
}

/** Ability checks and every skill the character can use, for the drop-down. */
function pickRollsFor(s) {
  return [
    // Ability checks include penalties like −2 while shaken.
    ...Object.entries(s.abilities).map(([ab, a]) => ({ label: `${ABILITY_NAMES[ab]} check`, dice: d20(a.mod + (s.abilityCheck || 0)) })),
    ...s.skills.filter((k) => k.usable).map((k) => ({ label: k.name, dice: d20(k.total) })),
    // Situational rolls with their bonus already in, like "Will save against fear".
    ...(s.situational || []).flatMap((n) => n.rolls || []).map((r) => ({ label: r.label, dice: d20(r.total) })),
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
  // Checked every few seconds: XP and levels for the corner, and a version that changes whenever anything on the sheet does,
  // so money spent in a shop, loot from the GM or damage in a fight shows up without reloading.
  const live = usePoll(id ? `/characters/${id}/progress` : null, 5000);
  const sheetVersion = live.data?.sheetVersion;
  const seenVersion = useRef(null);
  useEffect(() => {
    if (!sheetVersion) return;
    if (seenVersion.current && seenVersion.current !== sheetVersion) reload();
    seenVersion.current = sheetVersion;
  }, [sheetVersion, reload]);
  // A number fixed by hand from its Show math popup sends back the whole sheet (see MathPopup.jsx).
  useEffect(() => {
    const onFixed = (e) => e.detail?.character?.id === Number(id) && setData(() => ({ character: e.detail.character }));
    window.addEventListener('grimoire:fixed', onFixed);
    return () => window.removeEventListener('grimoire:fixed', onFixed);
  }, [id, setData]);
  // The party, so healing and buffs can go on someone else.
  const partyList = useApi(character?.campaignId ? `/campaigns/${character.campaignId}/characters` : null);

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
  if ((campaignId ? Number(campaignId) : null) !== (ch.campaignId ?? ch.npcOf)) return <Navigate to={characterPath(ch)} replace />;
  const s = ch.sheet;
  // What makes each number, for right-clicking it.
  const m = s.math || {};
  const back = ch.npcOf ? { to: `/campaigns/${ch.npcOf}/world`, label: 'Back to the world book' }
    : ch.campaignId ? { to: `/campaigns/${ch.campaignId}/party`, label: 'Back to the party' } : { to: '/play', label: 'All your characters' };
  const update = (changes) => setData((d) => ({ character: { ...d.character, ...changes } }));
  const replace = (changed) => setData(() => ({ character: changed }));
  const party = partyList.data?.characters || [];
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
  const setDaily = (ability, used) =>
    run(async () => {
      // The whole sheet comes back: burn changes nonlethal damage and elemental overflow.
      const { character } = await api(`/characters/${ch.id}/daily`, { method: 'PATCH', body: { key: ability.key, used } });
      replace(character);
    });
  const shoot = (itemId) =>
    run(async () => {
      const { character } = await api(`/characters/${ch.id}/items/${itemId}/shoot`, { method: 'POST' });
      replace(character);
    });
  const setWear = (body) =>
    run(async () => {
      const { character } = await api(`/characters/${ch.id}/wear`, { method: 'PATCH', body });
      replace(character);
    });
  const changeHp = (body) =>
    run(async () => {
      // The whole sheet comes back: nonlethal damage can stagger or knock out.
      const { character } = await api(`/characters/${ch.id}/hp`, { method: 'PATCH', body });
      replace(character);
    });

  // Where a number fixed by hand is saved, for whoever can change the sheet.
  const fixUrl = ch.canEdit ? `/characters/${ch.id}/fixes` : undefined;
  const left = (
    <article className="sheet" aria-labelledby="sheet-name" data-fix-url={fixUrl}>
      <p className="eyebrow">
        <Link to={back.to}>{back.label}</Link>
      </p>
      <header className="sheet-header">
        <div>
          <h1 className="sheet-name" id="sheet-name">{ch.shownName || ch.name}</h1>
          {s.identity && s.identity.now !== 'social' && (
            <p className="identity-of small">{s.identity.now === 'vigilante' ? 'Vigilante identity of' : 'In a mundane guise:'} {ch.name}</p>
          )}
          <p className="muted">
            <span {...ruleProps({ id: ch.raceId })}>{s.race}</span>{' '}
            {ch.classes.map((c, i) => (
              <span key={c.id}>{i > 0 && ' / '}<span {...ruleProps({ id: c.id })}>{c.name} {c.levels}</span></span>
            ))}
            {(s.identity?.alignment || ch.alignment) && ` · ${s.identity?.alignment || ch.alignment}`}
            {s.mythic && ` · ${s.mythic.pathName} tier ${s.mythic.tier}`} · played by {ch.userId === user.id ? 'you' : ch.owner}
          </p>
          {ch.npcOf && <NpcRules classes={ch.classes} />}
        </div>
        <div className="sheet-corner">
          <LevelCorner ch={ch} progress={live.data?.progress} />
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
      <Identity ch={ch} onCharacter={replace} />
      <ErrorNote error={actionError} />
      {/* On a phone the dice come after the long skill list, so this jumps straight to them. */}
      <a href="#quick-rolls" className="jump-link small">Jump to quick rolls ↓</a>
      {s.spells.length > 0 && <a href="#spells" className="jump-link small">Jump to spells ↓</a>}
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
              <span className="score" title={a.score !== a.base ? `${a.base} before race, items, spells and the rest` : undefined} {...mathProps(ABILITY_NAMES[ab], a.math)}>{a.score}</span>
            )}
            <span className="mod" {...mathProps(ABILITY_NAMES[ab], a.math)}>{signed(a.mod)}</span>
            {(a.damage || a.drain) && <span className="wear-mark small">{[a.damage && `${a.damage} dmg`, a.drain && `${a.drain} drain`].filter(Boolean).join(', ')}</span>}
          </div>
        ))}
      </section>

      <section className="vitals" aria-label="Health and defenses">
        <HpBox hp={s.hp} math={m} canEdit={ch.canEdit} onChange={changeHp} onClearNonlethal={() => setWear({ nonlethal: 0 })} deadAt={s.mythic ? s.mythic.deadAt : -s.abilities.con.score} hardToKill={Boolean(s.mythic)} />
        <Wear wear={s.wear} canEdit={ch.canEdit} onSave={setWear} />
        {s.load && <LoadLine load={s.load} />}
        <dl className="stat-row">
          <Stat label="AC" value={s.ac.total} math={mathProps('Armor Class', m.ac?.total)}
            sub={<><span {...mathProps('Touch AC', m.ac?.touch)}>touch {s.ac.touch}</span> · <span {...mathProps('Flat-footed AC', m.ac?.flatFooted)}>flat {s.ac.flatFooted}</span></>} />
          <Stat label="Init" value={signed(s.initiative)} math={mathProps('Initiative', m.initiative, true)} />
          <Stat label="BAB" value={signed(s.bab)} math={mathProps('Base attack bonus', m.bab, true)} />
          <Stat label="CMB" value={signed(s.cmb)} math={mathProps('Combat maneuver bonus', m.cmb, true)} sub={<span {...mathProps('Combat maneuver defense', m.cmd)}>CMD {s.cmd}</span>} />
          <Stat label="Speed" value={`${s.speed} ft`} math={mathProps('Speed (feet)', m.speed)} sub={s.otherSpeeds.length ? <Listed text={s.otherSpeeds.join(', ')} math={m.otherSpeeds} keyOf={(p) => p.split(' ')[0]} title={(k) => `${k[0].toUpperCase()}${k.slice(1)} speed (feet)`} /> : undefined} />
        </dl>
        {s.senses?.length > 0 && <p className="small">Senses: {s.senses.join(', ')}</p>}
        <dl className="stat-row">
          <Stat label="Fort" value={signed(s.saves.fortitude)} math={mathProps('Fortitude save', m.saves?.fortitude, true)} />
          <Stat label="Ref" value={signed(s.saves.reflex)} math={mathProps('Reflex save', m.saves?.reflex, true)} />
          <Stat label="Will" value={signed(s.saves.will)} math={mathProps('Will save', m.saves?.will, true)} />
        </dl>
        <Conditions ch={ch} onCharacter={replace} />
      </section>
      <ActiveEffects ch={ch} onCharacter={replace} />
      <Defenses defenses={s.defenses} srMath={m.spellResistance} drMath={m.dr} resistMath={m.resist} />

      <Skills ch={ch} onCharacter={replace} />
    </article>
  );

  const feats = [...ch.feats].sort(byName);
  const right = (
    <div className="sheet" data-fix-url={fixUrl}>
      <div id="quick-rolls">
        <DiceTray title="Quick rolls" quickRolls={quickRollsFor(s)} pickRolls={pickRollsFor(s)} />
      </div>
      {s.mythic && (
        <Mythic mythic={s.mythic} names={ch.mythicNames || {}} canEdit={ch.canEdit} onPower={setMythicPower} rulesBase={rulesBase} />
      )}
      <DailyUses list={s.daily} canEdit={ch.canEdit} onUsed={setDaily} />
      <Actions ch={ch} party={party} onCharacter={replace} />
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
                <td>
                  <span {...ruleProps({ id: ch.items.find((i) => i.name === a.name && i.category === 'weapon')?.entryId })}>{a.label || a.name}</span>
                  {a.note && <div className="muted small">{a.note}</div>}
                  {a.powers?.map((p) => <div key={p} className="muted small">{p}</div>)}
                  {a.ammo && (
                    <div className={`small ${a.ammo.count ? 'muted' : 'warn-text'}`}>
                      {a.ammo.count ? `${a.ammo.count} ${a.ammo.name} left` : 'Out of ammunition'}
                      {a.ammo.count > 0 && ch.canEdit && (
                        <>
                          {' '}
                          <button type="button" className="link-button" aria-label={`Shoot ${a.name}`} onClick={() => shoot(a.ammo.itemId)}>Shoot</button>
                        </>
                      )}
                    </div>
                  )}
                </td>
                <td {...mathProps(`${a.label || a.name} attack`, a.math?.attack, true)}>{a.attacks}</td>
                <td {...mathProps(`${a.label || a.name} damage bonus`, a.math?.damage, true)}>{a.damage ?? '—'}</td>
                <td>{a.crit ?? '—'}</td>
              </tr>
            ))}
            {!s.attacks.length && (
              <tr>
                <td colSpan="4" className="muted">
                  No weapons equipped.
                  {ch.canEdit && ' Put a weapon in a hand under Gear, or find one with Search all items.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <RacialTraits race={s.race} raceId={ch.raceId} traits={s.racialTraits || []} />
      <CustomTraits ch={ch} onCharacter={replace} />
      <LanguagesAndProficiency s={s} />
      <ClassFeatures ch={ch} />
      <Spellbook ch={ch} party={party} rulesBase={rulesBase} onCharacter={replace} />
      <GearSlots ch={ch} onCharacter={replace} />
      <Inventory ch={ch} party={party} onCharacter={replace} />
      <Companions ch={ch} />
      <section>
        <h2>
          Feats
          {s.featSlots.chosen < s.featSlots.available && (
            <span className="small ranks-left"><span {...mathProps('Feats left to pick', s.math?.featsLeft)}>{s.featSlots.available - s.featSlots.chosen}</span> to pick of <span {...mathProps('Feats available', s.math?.featSlots)}>{s.featSlots.available}</span>{ch.canEdit ? ' (change the build)' : ''}</span>
          )}
        </h2>
        <ul className="feat-list">
          {feats.map((f) => (
            <li key={`${f.id}|${f.choice}`}>
              <Link to={`${rulesBase}/entry/${f.id}`}>{f.name}</Link>
              {f.choice && ` (${f.choice})`}
            </li>
          ))}
          {(s.grantedFeats || []).map((f) => (
            <li key={`granted|${f.id}|${f.choice}`}>
              <Link to={`${rulesBase}/entry/${f.id}`}>{featName(f.id)}</Link>
              {f.choice && ` (${f.choice})`}
              <span className="muted small"> · from {f.from}</span>
            </li>
          ))}
        </ul>
        {!ch.feats.length && !s.grantedFeats?.length && <p className="muted">No feats chosen.</p>}
        {/* Only once every feat is picked, when someone would go looking for more room. */}
        {ch.canEdit && s.featSlots.chosen >= s.featSlots.available && <p className="small muted">Extra feats from your GM or a house rule? <AddTraitLink>Add bonus feats with a custom trait</AddTraitLink>, then pick them under Change build.</p>}
      </section>
      <Situational notes={s.situational} />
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
function LevelCorner({ ch, progress }) {
  const p = progress || ch.progress;
  if (!p) return null;
  const span = p.xpGame && p.nextXp ? p.nextXp - p.levelXp : 0;
  const pct = span ? Math.min(100, Math.max(0, ((p.xp - p.levelXp) / span) * 100)) : 100;
  return (
    <div className="level-corner">
      {p.xpGame && (
        <div className="xp" aria-live="polite">
          <span className="xp-total">{p.xp.toLocaleString('en-US')} XP</span>
          {p.nextXp && <span className="muted small"> / {p.nextXp.toLocaleString('en-US')} for level {p.level + 1}</span>}
          {p.nextXp > p.xp && <span className="muted small xp-to-go"><span {...mathProps('XP to the next level', shownMath(p.nextXp - p.xp, [[`Level ${p.level + 1} needs`, p.nextXp], ['XP you have', -p.xp]]))}>{(p.nextXp - p.xp).toLocaleString('en-US')}</span> XP to go</span>}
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

/**
 * What each class has given the character so far. Repeats show once: Bonus feat ×3, and only the latest Bravery.
 * Right-click one and choose View to read it in the class's rules.
 */
/** The heritage and alternate racial traits taken, each with what it replaced. */
function RacialTraits({ race, raceId, traits }) {
  if (!traits.length) return null;
  return (
    <section className="class-features">
      <h2>Racial traits <span className="muted small">(right-click or press and hold one to read it)</span></h2>
      <p className="feature-line">
        <strong {...ruleProps({ id: raceId })}>{race}:</strong>{' '}
        {traits.map((t, i) => (
          <span key={t.name}>
            {i > 0 && ', '}
            <span className="feature-name" title={t.description || `Replaces ${t.replaces.join(', ')}`} {...(t.id ? ruleProps({ id: t.id }) : {})}>{t.name}</span>
            {t.picks?.length > 0 && <span className="muted"> ({t.picks.join(', ')})</span>}
          </span>
        ))}
      </p>
      {traits.filter((t) => t.description).map((t) => <p key={t.name} className="muted small">{t.name}: {t.description}</p>)}
    </section>
  );
}

function ClassFeatures({ ch }) {
  const groups = (ch.classFeatures || []).map((c) => {
    const byBase = new Map();
    for (const f of c.features) {
      const base = f.name.replace(/\s+(\+?\d+(d\d+)?|\(.*\))$/, '');
      const seen = byBase.get(base);
      byBase.set(base, { name: f.name, level: seen?.level ?? f.level, entryId: f.entryId, count: (seen?.count ?? 0) + (seen && seen.name !== f.name ? 0 : 1) });
    }
    return { ...c, list: [...byBase.values()] };
  }).filter((c) => c.list.length);
  if (!groups.length) return null;
  // A vigilante's talents that don't work in the identity they're in now.
  const now = ch.sheet?.identity?.now;
  const idle = (classId, label) => {
    if (!now || !/classes\/vigilante$/.test(classId)) return null;
    if (label === 'Social talents' && now !== 'social') return 'only in the social identity';
    if (label === 'Vigilante talents' && now === 'mundane') return 'not while in a mundane guise';
    if (label === 'Vigilante talents' && now === 'social') return 'using one now risks giving you away';
    return null;
  };
  // Class abilities first, then archetype ones and picked options (a bloodline, rage powers), each labelled with where it comes from.
  const worked = [...(ch.sheet?.classAbilities || []).map((f) => ({ ...f, from: f.className })),
    ...(ch.sheet?.archetypeFeatures || []).map((f) => ({ ...f, from: f.archetype }))];
  return (
    <section className="class-features">
      <h2>Class features <span className="muted small">(right-click or press and hold one to read it)</span></h2>
      {groups.map((c) => (
        <p key={c.classId} className="feature-line">
          <strong {...ruleProps({ id: c.classId })}>{c.className}</strong>
          {c.archetypes?.map((a) => <span key={a.id} className="muted"> (<span {...ruleProps({ id: a.id })}>{a.name}</span>)</span>)}
          <strong>:</strong>{' '}
          {c.list.map((f, i) => (
            <span key={f.name}>
              {i > 0 && ', '}
              <span className="feature-name" {...(f.entryId ? ruleProps({ id: f.entryId }) : ruleProps({ kind: 'class-feature', name: f.name, classId: c.classId }))}>{f.name}</span>
              {f.count > 1 && <span className="muted small"> ×{f.count}</span>}
            </span>
          ))}
          {c.choices?.map((g) => (
            <span key={g.label} className={`feature-choice${/^(only|not)/.test(idle(c.classId, g.label) || '') ? ' idle' : ''}`}>
              <br /><span className="muted">{g.label}:</span>{' '}
              {g.options.map((o, i) => (
                <span key={`${o.id}-${i}`}>{i > 0 && ', '}<span className="feature-name" {...ruleProps({ id: o.id.split('#')[0] })}>{o.name}</span></span>
              ))}
              {idle(c.classId, g.label) && <span className="muted small"> ({idle(c.classId, g.label)})</span>}
            </span>
          ))}
        </p>
      ))}
      {worked.length > 0 && <WorkedAbilities list={worked} />}
    </section>
  );
}

/** Each class and archetype feature's rules with the character's numbers worked in, opened one at a time. */
function WorkedAbilities({ list }) {
  return (
    <div className="archetype-abilities">
      <h3>Abilities <span className="muted small">(with your numbers)</span></h3>
      {list.map((f) => {
        // A wild talent's stat line goes on its own line, and the summary starts with what it does.
        const talent = talentStats(f.text);
        const body = talent ? f.text.slice(talent.at) : f.text;
        const first = body.length > 150 ? `${body.slice(0, 140).replace(/\s+\S*$/, '')}…` : body;
        return (
          <details key={`${f.classId}-${f.from}-${f.name}`}>
            <summary><strong>{f.name}</strong> <span className="muted small">({f.from === f.name ? '' : `${f.from}, `}level {f.level})</span> <span className="summary-text">{first}</span></summary>
            {talent && (
              <p className="small talent-stats">
                {talent.stats.map(([label, value], i) => <span key={label}>{i > 0 && ' · '}<span className="muted">{label}</span> {value}</span>)}
              </p>
            )}
            <p><WithNumbers text={f.text} numbers={f.numbers} title={f.name} from={talent?.at} /></p>
          </details>
        );
      })}
    </div>
  );
}

/** Rules text with each worked-out number right-clickable for its math. */
function WithNumbers({ text, numbers = [], title, from = 0 }) {
  const out = [];
  for (const n of [...numbers].sort((a, b) => a.at - b.at)) {
    if (n.at < from) continue;
    out.push(text.slice(from, n.at));
    out.push(<span key={n.at} className="text-number" {...mathProps(title, n.math, n.bonus)}>{text.slice(n.at, n.at + n.len)}</span>);
    from = n.at + n.len;
  }
  out.push(text.slice(from));
  return out;
}

/** Carrying weight and the load limits from Strength, each with its math. */
function LoadLine({ load }) {
  const mm = load.math || {};
  return (
    <p className="small load-line">
      {load.carried > 0 ? <>Carrying <span {...mathProps('Weight carried (lb.)', mm.carried)}>{load.carried}</span> lb.</> : 'Carrying nothing'}:{' '}
      <strong>{load.load === 'overloaded' ? 'overloaded' : `${load.load} load`}</strong>{' '}
      <span className="muted">(light up to <span {...mathProps('Light load (lb.)', mm.light)}>{load.light}</span> lb., medium up to{' '}
        <span {...mathProps('Medium load (lb.)', mm.medium)}>{load.medium}</span>, heavy up to <span {...mathProps('Heavy load (lb.)', mm.heavy)}>{load.heavy}</span>)</span>
    </p>
  );
}

/** What the character speaks and is proficient with. */
function LanguagesAndProficiency({ s }) {
  const p = s.proficiency;
  const extra = (s.languages?.slots || 0) - (s.languages?.picked?.length || 0);
  return (
    <section className="languages">
      {s.deity && (
        <p className="feature-line">
          <strong>Deity:</strong> {s.deity.name || 'unnamed'}
          {s.deity.weapon && <span className="muted"> · favored weapon {s.deity.weapon.toLowerCase()}</span>}
        </p>
      )}
      <p className="feature-line">
        <strong>Languages:</strong> {s.languages?.known.join(', ') || 'none'}
        {extra > 0 && <span className="muted small"> · <span {...mathProps('Languages left to pick', s.languages.math && shownMath(extra, [['Bonus languages', s.languages.slots], ['Picked', -(s.languages.picked?.length || 0)]]))}>{extra}</span> more to pick of <span {...mathProps('Bonus languages', s.languages.math)}>{s.languages.slots}</span> (change the build)</span>}
      </p>
      {p && (p.kinds.length > 0 || p.weapons.length > 0) && (
        <p className="feature-line">
          <strong>Proficient with:</strong> {[...p.kinds, ...p.weapons.map((w) => w.toLowerCase())].join(', ')}
          {p.familiar.length > 0 && `; ${p.familiar.join(' and ')} weapons count as martial`}
        </p>
      )}
    </section>
  );
}

/** A feat's name from its id: 'pf1e:crb:feats/skill-focus' -> 'Skill Focus'. */
const featName = (id) => id.split('/').pop().split('-').map((w) => (['of', 'the', 'and', 'in'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');

/** An NPC's CR, the XP it's worth and the gear the Core Rulebook gives an NPC of its level. */
function NpcRules({ classes }) {
  const n = npcSummary(classes);
  const gp = (v) => `${v.toLocaleString()} gp`;
  return (
    <p className="small npc-rules">
      <strong>NPC, CR {n.cr}</strong> ({n.xp?.toLocaleString()} XP) · {n.heroic ? 'heroic' : 'basic'} NPC · gear worth {gp(n.gear.total)}
      <span className="muted"> (weapons {gp(n.gear.weapons)}, protection {gp(n.gear.protection)}{n.gear.magic ? `, magic ${gp(n.gear.magic)}` : ''}, limited use {gp(n.gear.limited)}, other gear {gp(n.gear.gear)})</span>
    </p>
  );
}


/** "level 3, and 2 at level 5" from tier levels [3, 5, 5]. */
const tiersByLevel = (levels) => {
  const counts = levels.reduce((m, l) => m.set(l, (m.get(l) || 0) + 1), new Map());
  return [...counts].map(([l, n]) => (n > 1 ? `${n} at level ${l}` : `level ${l}`)).join(', ');
};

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
          <span className="power-left">{left}</span> <span className="muted">/ <span {...mathProps('Mythic power a day', m.powerMath)}>{m.powerMax}</span> mythic power left today</span>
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
        <Stat label="Path HP" value={`+${m.hpFromTiers}`} math={mathProps('Hit points from mythic tiers', m.hpMath, true)} />
        {m.initiativeBonus > 0 && <Stat label="Init bonus" value={`+${m.initiativeBonus}`} math={mathProps('Mythic initiative bonus', m.initiativeMath, true)} />}
        <Stat label="Dies at" value={signed(m.deadAt)} sub="Hard to Kill" math={mathProps('Dies at (hit points)', m.deadMath)} />
      </dl>
      <p className="small muted">
        Tiers gained at {tiersByLevel(m.tierLevels)}.
        {m.boosts.length > 0 && ` Ability increases: ${m.boosts.map((ab) => `+2 ${ab.toUpperCase()}`).join(', ')}.`}
        {' '}Mythic feats: <span {...mathProps('Mythic feat slots', m.featMath)}>{m.featSlots}</span> extra feat slot{m.featSlots === 1 ? '' : 's'}.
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

/** One labeled number, like AC or Init. math lets a right-click show what adds up to it (see sheet/math.js). */
function Stat({ label, value, sub, math }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        <span {...math}>{value}</span>
        {sub && <small>{sub}</small>}
      </dd>
    </div>
  );
}

/** Current HP with a health bar, and damage, heal and temporary HP buttons for whoever can edit. */
function HpBox({ hp, canEdit, onChange, onClearNonlethal, deadAt, hardToKill, math }) {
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
        <span className="hp-current" {...mathProps('Hit points now', math.hpCurrent)}>{hp.current}</span>
        <span className="muted">/ <span {...mathProps('Maximum hit points', math.hp)}>{hp.max}</span> HP</span>
        {hp.temp > 0 && <span className="chip">+{hp.temp} temp</span>}
        {hp.nonlethal > 0 && <span className="chip" {...mathProps('Nonlethal damage', math.nonlethal)}>{hp.nonlethal} nonlethal{hp.fromBurn ? ` (${hp.fromBurn} from burn)` : ''}</span>}
      </div>
      {hp.nonlethal > 0 && hp.current > 0 && hp.nonlethal >= hp.current && (
        <p className="dying">{hp.nonlethal === hp.current ? 'Staggered (nonlethal damage equals hit points)' : 'Unconscious (more nonlethal damage than hit points)'}</p>
      )}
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
          <button type="button" className="button small ghost" onClick={() => apply('nonlethal')} disabled={!typed}>
            Nonlethal
          </button>
          {hp.nonlethal > (hp.fromBurn || 0) && <button type="button" className="link-button small" onClick={onClearNonlethal}>Clear nonlethal</button>}
        </div>
      )}
    </div>
  );
}

/** Ability damage and drain and negative levels: shown when there are any, and set by the player or the GM. */
function Wear({ wear, canEdit, onSave }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(null);
  if (!wear) return null;
  const any = wear.negativeLevels || Object.keys(wear.damage).length || Object.keys(wear.drain).length;
  if (!any && !canEdit) return null;
  const start = () => { setForm({ damage: { ...wear.damage }, drain: { ...wear.drain }, negativeLevels: wear.negativeLevels }); setOpen(true); };
  const num = (v) => Math.max(0, Number.parseInt(v, 10) || 0);
  const save = () => {
    const clean = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, num(v)]).filter(([, v]) => v));
    onSave({ abilityDamage: clean(form.damage), abilityDrain: clean(form.drain), negativeLevels: num(form.negativeLevels) });
    setOpen(false);
  };
  const words = [wear.negativeLevels && `${wear.negativeLevels} negative level${wear.negativeLevels === 1 ? '' : 's'}`,
    ...Object.entries(wear.damage).map(([k, v]) => `${v} ${k.toUpperCase()} damage`), ...Object.entries(wear.drain).map(([k, v]) => `${v} ${k.toUpperCase()} drain`)].filter(Boolean);
  return (
    <div className="wear">
      {words.length > 0 && <p className="small"><strong>Worn down:</strong> {words.join(', ')}. <span className="muted">Rest heals 1 point of each ability damage; drain and negative levels need restoration.</span></p>}
      {canEdit && !open && <button type="button" className="link-button small" onClick={start}>Ability damage, drain or negative levels</button>}
      {open && (
        <div className="wear-form">
          <table className="table">
            <thead><tr><th /> {Object.keys(ABILITY_NAMES).map((ab) => <th key={ab}>{ab.toUpperCase()}</th>)}</tr></thead>
            <tbody>
              {['damage', 'drain'].map((kind) => (
                <tr key={kind}>
                  <th scope="row">{kind === 'damage' ? 'Damage' : 'Drain'}</th>
                  {Object.keys(ABILITY_NAMES).map((ab) => (
                    <td key={ab}><input type="number" min="0" max="60" className="score-input" aria-label={`${ABILITY_NAMES[ab]} ${kind}`} value={form[kind][ab] || ''}
                      onChange={(e) => setForm({ ...form, [kind]: { ...form[kind], [ab]: e.target.value } })} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <label className="inline-label">Negative levels <input type="number" min="0" max="40" value={form.negativeLevels || ''} onChange={(e) => setForm({ ...form, negativeLevels: e.target.value })} /></label>
          <button type="button" className="button small" onClick={save}>Save</button>
          <button type="button" className="link-button small" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      )}
    </div>
  );
}

/** Spell resistance, energy resistance and damage reduction, if the character has any. */
function Defenses({ defenses, srMath, drMath, resistMath }) {
  if (!defenses.spellResistance && !defenses.resist && !defenses.dr && !defenses.immune?.length && !defenses.vulnerable?.length) return null;
  return (
    <section>
      <h2>Defenses</h2>
      <dl className="stat-block">
        {defenses.spellResistance && (
          <div>
            <dt>Spell resistance</dt>
            <dd><span {...mathProps('Spell resistance', srMath)}>{defenses.spellResistance}</span></dd>
          </div>
        )}
        {defenses.resist && (
          <div>
            <dt>Resistance</dt>
            <dd><Listed text={defenses.resist} math={resistMath} keyOf={(p) => p.split(' ')[0]} title={(k) => `${k[0].toUpperCase()}${k.slice(1)} resistance`} /></dd>
          </div>
        )}
        {defenses.dr && (
          <div>
            <dt>Damage reduction</dt>
            <dd><Listed text={defenses.dr} math={drMath} keyOf={(p) => p.split('/')[1]} title={(k) => `Damage reduction (${k === '—' ? 'nothing gets past it' : k})`} /></dd>
          </div>
        )}
        {defenses.immune?.length > 0 && (
          <div>
            <dt>Immune</dt>
            <dd>{defenses.immune.join(', ')}</dd>
          </div>
        )}
        {defenses.vulnerable?.length > 0 && (
          <div>
            <dt>Vulnerable</dt>
            <dd>{defenses.vulnerable.join(', ')} (half again as much damage)</dd>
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
      <p className="muted small">These only apply sometimes, so they aren’t added into the numbers above. Their rolls are in Quick rolls.</p>
      {SITUATIONAL_GROUPS.filter(([key]) => notes.some((n) => n.target === key)).map(([key, label]) => (
        <div key={key}>
          <h3>{label}</h3>
          <ul>
            {notes.filter((n) => n.target === key).map((n) => (
              <li key={n.text}>
                {n.text} <span className="muted small">({n.source})</span>
                {(n.rolls || n.totals) && (
                  <div className="situational-worked small">
                    {[...(n.rolls || []).map((r) => ({ label: r.label, shown: signed(r.total), math: r.math, bonus: true })),
                      ...(n.totals || []).map((t) => ({ label: t.label, shown: t.value, math: t.math }))].map((r, i) => (
                      <span key={r.label}>{i > 0 && ' · '}{r.label} <span {...mathProps(r.label, r.math, r.bonus)}>{r.shown}</span></span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
