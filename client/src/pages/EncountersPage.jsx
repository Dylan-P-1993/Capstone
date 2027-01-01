import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePoll } from '../hooks/usePoll.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { Spread } from '../components/Book.jsx';
import Tracker from '../combat/Tracker.jsx';
import MonsterShelf from '../combat/MonsterShelf.jsx';
import { useCampaign } from '../campaign/CampaignBook.jsx';
import { encounterDifficulty } from '../../../shared/pf1e/encounter.js';
import { andList } from '../../../shared/pf1e/words.js';
import { ruleProps } from '../rules/ruleRef.js';

export const STATUS_WORDS = { draft: 'not started', active: 'running', ended: 'ended' };

/** A campaign's fights. The GM plans and runs them; players watch the running fight and end their own turns. */
export default function EncountersPage() {
  const { campaign } = useCampaign();
  return campaign.role === 'gm' ? <EncounterManager campaignId={campaign.id} /> : <PlayerCombat campaignId={campaign.id} />;
}

/** While a fight runs, the browser tab shows the round and whose turn it is, so it can be seen from another tab. */
function useFightTitle(fight, mine) {
  const { campaign } = useCampaign() || {};
  const running = fight?.status === 'active';
  const acting = running ? fight.combatants.find((c) => c.id === fight.currentCombatantId) : null;
  const whose = acting ? (mine && acting.ownerId === mine ? 'Your turn' : `${acting.name}’s turn`) : null;
  const round = running ? fight.round : null;
  useEffect(() => {
    if (whose && campaign?.name) document.title = `Round ${round} · ${whose} · ${campaign.name} · Grimoire`;
  }, [whose, round, campaign?.name]);
}

/** What players see: their own characters on the left page, the whole initiative order on the right. Checked every 3 seconds. */
function PlayerCombat({ campaignId }) {
  const { user } = useAuth();
  const { myCharacters = [] } = useCampaign() || {};
  const live = usePoll(`/campaigns/${campaignId}/encounters/active`);
  const fight = live.data?.encounter;
  useFightTitle(fight, user.id);

  if (!live.data) {
    return <Spread left={live.error ? <ErrorNote error={live.error} onRetry={live.refresh} /> : <Loading />} right={null} />;
  }
  if (!fight) {
    return (
      <Spread
        left={
          <div className="empty-state">
            <h1 className="title small">No fight right now</h1>
            <p className="muted">When your GM starts a fight, the initiative order shows up here by itself.</p>
          </div>
        }
        right={
          <div>
            <h2>While you wait</h2>
            <p>
              Your <Link to={`/campaigns/${campaignId}/sheet`}>character sheet</Link> has quick rolls for initiative,
              attacks and saves, with your bonuses already added.
            </p>
            <p className="muted">
              Once the fight starts, you’ll see whose turn it is, your HP and conditions, and an End my turn button when
              it’s your go.
            </p>
          </div>
        }
      />
    );
  }

  const mine = fight.combatants.filter((c) => c.ownerId === user.id);
  const acting = fight.combatants.find((c) => c.id === fight.currentCombatantId);
  const myTurn = fight.status === 'active' && acting?.ownerId === user.id;
  return (
    <Spread
      left={
        <div className="player-combat">
          <p className="eyebrow">Initiative</p>
          <h1 className="title small">{fight.name}</h1>
          {myTurn && (
            <p className="your-turn" role="status">
              It’s your turn, {acting.name}!
            </p>
          )}
          {/* Errors from a check are shown, but the last good copy of the fight stays on screen. */}
          <ErrorNote error={live.error} />
          {mine.length > 0 ? (
            <section className="my-combatants" aria-label="Your characters in this fight">
              {mine.map((c) => (
                <div key={c.id} className="my-combatant">
                  <Link to={`/campaigns/${campaignId}/characters/${c.characterId}`} className="my-name">{c.name}</Link>
                  <span className={c.hpCurrent <= 0 ? 'dying' : ''}>
                    HP {c.hpCurrent}/{c.hpMax} · AC {c.armorClass}
                  </span>
                  <span>
                    {c.conditions.length
                      ? c.conditions.map((k) => (
                          <span className="chip" key={k.id} {...ruleProps({ kind: 'condition', name: k.name })}>
                            {k.name}
                            {k.roundsRemaining ? ` (${k.roundsRemaining} ${k.roundsRemaining === 1 ? 'round' : 'rounds'})` : ''}
                          </span>
                        ))
                      : <span className="muted small">No conditions</span>}
                  </span>
                </div>
              ))}
            </section>
          ) : (
            <p className="muted">None of your characters are in this fight.</p>
          )}
          {/* Characters that joined the campaign after the fight began aren't in it until the GM adds them. */}
          {(() => {
            const out = myCharacters.filter((c) => !fight.combatants.some((x) => x.characterId === c.id));
            return out.length > 0 && mine.length > 0 && (
              <p className="muted small">{andList(out.map((c) => c.name))} {out.length === 1 ? 'isn’t' : 'aren’t'} in this fight. Ask your GM to add them.</p>
            );
          })()}
          <p className="muted small">This updates by itself every few seconds.</p>
        </div>
      }
      right={<Tracker encounter={fight} isGM={false} me={user} onChange={live.accept} onRefresh={live.refresh} />}
    />
  );
}

/** The GM's fights in one campaign: the list on the left page, the chosen fight on the right. */
function EncounterManager({ campaignId }) {
  const { user } = useAuth();
  const list = useApi(`/campaigns/${campaignId}/encounters`);
  // The running fight is checked every 3 seconds, so turns players end show up here.
  const live = usePoll(`/campaigns/${campaignId}/encounters/active`);
  useFightTitle(live.data?.encounter, null);
  const [selectedId, setSelectedId] = useState(null);
  // A fight marker on the map links here with ?fight= to open that fight.
  const [params] = useSearchParams();
  const asked = Number(params.get('fight')) || null;
  const runningId = live.data?.encounter?.id ?? null;
  const encounters = list.data?.encounters || [];
  const firstId = encounters[0]?.id ?? null;
  const builder = useBuilder(encounters, selectedId);

  // Open the fight the map asked for, or else the running fight, or else the newest one.
  const askedId = encounters.some((e) => e.id === asked) ? asked : null;
  useEffect(() => {
    if (selectedId === null && list.data) setSelectedId(askedId ?? runningId ?? firstId);
  }, [list.data, askedId, runningId, selectedId, firstId]);

  return (
    <Spread
      left={
        <>
          <p className="eyebrow">
            <Link to={`/campaigns/${campaignId}/bestiary`}>Bestiary</Link> · <Link to="/gm/encounters">Prepared fights</Link>
          </p>
          <h1 className="title small">Encounters</h1>
          {/* On a phone the fight comes after the monster list, so this jumps straight to it. */}
          {selectedId && <a href="#the-fight" className="jump-link small">Jump to the fight ↓</a>}
          <EncounterList
            list={list}
            encounters={encounters}
            selectedId={selectedId}
            onSelect={setSelectedId}
            createPath={`/campaigns/${campaignId}/encounters`}
            empty="Plan an encounter ahead of time, then start it when the fight begins."
          />
          <MonsterShelf {...builder.shelf} bestiaryPath={`/campaigns/${campaignId}/bestiary`} />
        </>
      }
      right={
        selectedId ? (
          <div id="the-fight">
          <EncounterDetail
            key={selectedId}
            id={selectedId}
            me={user}
            live={selectedId === runningId ? live : null}
            {...builder.detail}
            onListChange={() => {
              list.reload();
              live.refresh();
            }}
            onDeleted={() => {
              setSelectedId(null);
              list.reload();
              live.refresh();
            }}
          />
          </div>
        ) : (
          list.data && <p className="muted">Create an encounter to begin.</p>
        )
      }
    />
  );
}

/**
 * Joins the monster list on the left page to the open fight on the right page:
 * Add buttons go through the fight, and the fight lights up while a monster is dragged.
 */
export function useBuilder(encounters, selectedId) {
  const adder = useRef(null);
  // The monster being dragged from the list, or null.
  const [carrying, setCarrying] = useState(null);
  // Whether the pointer is over the fight while dragging.
  const [over, setOver] = useState(false);
  const open = encounters.find((e) => e.id === selectedId);
  return {
    shelf: {
      onAdd: (monster) => adder.current?.(monster),
      onDragChange: setCarrying,
      onOverChange: setOver,
      // Why monsters can't be added yet, or false when they can.
      disabled: !open ? 'none' : open.status === 'ended' ? 'ended' : false,
    },
    detail: { adder, carrying, over },
  };
}

/** A form to make a new encounter, and the list of encounters to choose from. */
export function EncounterList({ list, encounters, selectedId, onSelect, createPath, empty }) {
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const create = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { encounter } = await api(createPath, { method: 'POST', body: { name: name.trim() } });
      setName('');
      list.reload();
      onSelect(encounter.id);
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  return (
    <div className="encounter-list">
      <form className="new-encounter" onSubmit={create}>
        <label className="form-label" htmlFor="new-encounter-name">New encounter</label>
        <div className="add-row">
          <input
            id="new-encounter-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Like Goblin ambush"
            maxLength={100}
            required
          />
          <button className="button small" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create'}</button>
        </div>
      </form>
      <ErrorNote error={error} />
      {list.loading && <Loading />}
      <ErrorNote error={list.error} onRetry={list.reload} />
      <ul>
        {encounters.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              className={`encounter-link ${e.id === selectedId ? 'chosen' : ''}`}
              aria-current={e.id === selectedId ? 'true' : undefined}
              onClick={() => onSelect(e.id)}
            >
              <span className="encounter-name">{e.name}</span>
              <span className="small muted">
                {/* Encounters not in a campaign yet are prepared fights. */}
                <span className={`status status-${e.status}`}>{e.campaignId === null ? 'prepared' : STATUS_WORDS[e.status]}</span>
                {' · '}
                {e.combatantCount} in the fight
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.data && !encounters.length && <p className="muted small">{empty}</p>}
    </div>
  );
}

/**
 * One encounter: its controls, a form to add combatants, and the initiative order.
 * A prepared encounter (not in a campaign yet) can be moved into one of the GM's campaigns to run it.
 */
export function EncounterDetail({ id, me, live, onListChange, onDeleted, adder, carrying, over }) {
  // The running fight comes from the 3-second check; any other encounter is loaded once.
  const own = useApi(live ? null : `/encounters/${id}`);
  const encounter = live ? live.data?.encounter : own.data?.encounter;
  const [error, setError] = useState(null);
  const [note, setNote] = useState(null);

  const show = (res) => {
    if (live && res.encounter.status === 'active') live.accept(res);
    else own.setData(() => ({ encounter: res.encounter }));
  };
  const refresh = () => (live ? live.refresh() : own.reload());

  const run = async (action, { listChanged = false } = {}) => {
    setError(null);
    setNote(null);
    try {
      const res = await action();
      if (res?.encounter) show(res);
      if (listChanged) onListChange();
      return true;
    } catch (err) {
      setError(err);
      return false;
    }
  };

  const addMonster = async ({ id: monsterId, name, count }) => {
    const added = await run(() => api(`/encounters/${id}/combatants`, { method: 'POST', body: { monsterId, count } }),
      { listChanged: true });
    if (added) setNote(`Added ${count > 1 ? `${count} × ` : ''}${name}.`);
  };
  // The monster list's Add buttons add to whichever fight is open.
  useEffect(() => {
    if (!adder) return undefined;
    adder.current = addMonster;
    return () => {
      adder.current = null;
    };
  });

  if (!encounter) return own.error ? <ErrorNote error={own.error} /> : <Loading />;

  const prepared = encounter.campaignId === null;
  const unrolled = encounter.combatants.filter((c) => c.initiative === null).length;
  const rollInitiative = async () => {
    let first = null;
    const rolled = await run(async () => {
      const res = await api(`/encounters/${id}/roll-initiative`, { method: 'POST' });
      first = res?.encounter?.combatants?.[0];
      return res;
    });
    // Says who goes first, so the GM can call it out.
    if (rolled) setNote(first ? `Rolled initiative for everyone. ${first.name} goes first, on ${first.initiative}.` : 'Rolled initiative for everyone.');
  };
  const canDrop = encounter.status !== 'ended';
  const dragging = Boolean(carrying) && canDrop;
  const setStatus = (status) =>
    run(() => api(`/encounters/${id}`, { method: 'PATCH', body: { status } }), { listChanged: true });
  const remove = () => {
    if (!window.confirm(`Delete “${encounter.name}”? This can’t be undone.`)) return;
    run(async () => {
      await api(`/encounters/${id}`, { method: 'DELETE' });
      onDeleted();
    });
  };

  return (
    // The monster list drops onto anything marked data-drop="fight": here, the whole right page.
    <div className={`encounter-detail ${dragging ? 'dropping' : ''}`} data-drop={canDrop ? 'fight' : undefined}>
      <div className="title-row">
        <h2>
          {encounter.name}{' '}
          <span className={`status status-${encounter.status}`}>{prepared ? 'prepared' : STATUS_WORDS[encounter.status]}</span>
        </h2>
        <div className="button-row">
          {encounter.status === 'draft' && encounter.combatants.length > 0 && (
            <button type="button" className={`button ${unrolled ? '' : 'ghost'}`} onClick={rollInitiative}>
              Roll initiative
            </button>
          )}
          {!prepared && encounter.status === 'draft' && (
            <button type="button" className={`button ${unrolled ? 'ghost' : ''}`} onClick={() => setStatus('active')}
              disabled={!encounter.combatants.length || unrolled > 0}
              title={!encounter.combatants.length ? 'Add the party or some monsters first'
                : unrolled ? 'Roll initiative first' : undefined}>
              Start fight
            </button>
          )}
          {encounter.status === 'active' && (
            <button type="button" className="button ghost" onClick={() => setStatus('ended')}>End fight</button>
          )}
          {encounter.status === 'ended' && (
            <button type="button" className="button ghost" onClick={() => setStatus('draft')}>Run it again</button>
          )}
          <button type="button" className="link-button" onClick={remove}>Delete</button>
        </div>
      </div>
      <ErrorNote error={error} />
      <Difficulty encounter={encounter} />
      {encounter.status === 'ended' && !prepared && <AwardFightXp encounter={encounter} />}
      {prepared && <RunInCampaign encounter={encounter} run={run} />}
      {encounter.status !== 'ended' && <AddCombatants encounter={encounter} run={run} />}
      <div className={`fight-drop ${dragging ? 'dragging' : ''} ${over ? 'over' : ''}`}>
        {dragging && <p className="drop-hint" aria-hidden="true">Drop here to add to {encounter.name}</p>}
        {note && <p className="small added-note" role="status">{note}</p>}
        <Tracker encounter={encounter} isGM me={me} onChange={show} onRefresh={refresh} />
      </div>
    </div>
  );
}

/**
 * After a fight in an XP game: hands each character who was in it their share of the monsters' XP, with one button.
 * Pressing it again is stopped until the page is opened again, so the XP isn't given twice by accident.
 */
function AwardFightXp({ encounter }) {
  const { campaign } = useCampaign() || {};
  const [given, setGiven] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const monsters = encounter.combatants.filter((c) => c.monsterId);
  const heroes = encounter.combatants.filter((c) => c.characterId);
  if (campaign?.advancement !== 'xp' || !monsters.length || !heroes.length) return null;
  const each = Math.floor(encounterDifficulty(monsters.map((c) => c.xp), []).xp / heroes.length);
  if (!each) return null;
  const award = async () => {
    setBusy(true);
    setError(null);
    try {
      for (const h of heroes) await api(`/campaigns/${campaign.id}/xp`, { method: 'POST', body: { amount: each, characterId: h.characterId } });
      setGiven(each);
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };
  return (
    <div className="award-fight">
      {given ? (
        <p className="small" role="status">Gave {given.toLocaleString()} XP each to {andList(heroes.map((h) => h.name))}.</p>
      ) : (
        <p className="small">
          <button type="button" className="button small" disabled={busy} onClick={award}>Award the XP</button>{' '}
          {each.toLocaleString()} XP each to {andList(heroes.map((h) => h.name))}.
        </p>
      )}
      <ErrorNote error={error} />
    </div>
  );
}

/** The fight's total XP, its CR, and how hard it is for the characters in it. */
function Difficulty({ encounter }) {
  const monsters = encounter.combatants.filter((c) => c.monsterId);
  if (!monsters.length) return null;
  const levels = encounter.combatants.filter((c) => c.characterId && c.level).map((c) => c.level);
  const d = encounterDifficulty(monsters.map((c) => c.xp), levels);
  return (
    <p className="difficulty">
      <span className="stat-chip"><span className="muted">XP</span> {d.xp.toLocaleString()}</span>
      {/* What each character in the fight earns, for awarding XP afterwards. */}
      {levels.length > 0 && <span className="stat-chip"><span className="muted">each</span> {Math.floor(d.xp / levels.length).toLocaleString()}</span>}
      {d.cr && <span className="stat-chip"><span className="muted">CR</span> {d.cr}</span>}
      {d.difficulty ? (
        <span className={`difficulty-word difficulty-${d.difficulty.replace(' ', '-').toLowerCase()}`}>
          {d.difficulty} <span className="muted small">for party level {d.apl}</span>
        </span>
      ) : (
        <span className="muted small">Add the party to see how hard this is.</span>
      )}
    </p>
  );
}

/** Moves a prepared encounter into one of the GM's campaigns, ready to start there. */
function RunInCampaign({ encounter, run }) {
  const navigate = useNavigate();
  const campaigns = useApi('/campaigns');
  const [target, setTarget] = useState('');
  const mine = (campaigns.data?.campaigns || []).filter((c) => c.role === 'gm');
  // A GM with one campaign has nothing to choose, so it's picked already.
  const chosen = target || (mine.length === 1 ? String(mine[0].id) : '');

  const move = () =>
    run(async () => {
      await api(`/encounters/${encounter.id}`, { method: 'PATCH', body: { campaignId: Number(chosen) } });
      navigate(`/campaigns/${chosen}/combat`);
    });

  return (
    <div className="run-in-campaign edit-row">
      {mine.length ? (
        <>
          <label className="inline-label">
            Run it in
            <select value={chosen} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Choose a campaign…</option>
              {mine.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <button type="button" className="button small" disabled={!chosen} onClick={move}>
            Move to campaign
          </button>
        </>
      ) : (
        campaigns.data && (
          <span className="muted small">
            <Link to="/gm">Start a campaign</Link> to run this fight with your players.
          </span>
        )
      )}
    </div>
  );
}

/** Adds the party or one character. Characters need a campaign; monsters come from the list on the left page. */
function AddCombatants({ encounter, run }) {
  const campaignId = encounter.campaignId;
  const [characterId, setCharacterId] = useState('');
  const party = useApi(campaignId ? `/campaigns/${campaignId}/characters` : null);

  const inFight = new Set(encounter.combatants.map((c) => c.characterId).filter(Boolean));
  const available = (party.data?.characters || []).filter((c) => !inFight.has(c.id));
  const add = (body) =>
    run(() => api(`/encounters/${encounter.id}/combatants`, { method: 'POST', body }), { listChanged: true });


  return (
    <div className="add-combatants">
      {campaignId ? (
        <div className="edit-row">
          <button type="button" className="button small" onClick={() => add({ party: true })} disabled={!available.length}>
            {encounter.combatants.some((c) => c.characterId) ? 'Add the rest of the party' : 'Add the whole party'}
          </button>
          {available.length > 0 && (
            <>
              <label className="inline-label">
                or one character
                <select value={characterId} onChange={(e) => setCharacterId(e.target.value)}>
                  <option value="">Choose…</option>
                  {available.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.owner})</option>)}
                </select>
              </label>
              <button
                type="button"
                className="button small ghost"
                disabled={!characterId}
                onClick={() => {
                  add({ characterId: Number(characterId) });
                  setCharacterId('');
                }}
              >
                Add
              </button>
            </>
          )}
          {party.data && !available.length && (
            <span className="muted small">
              {party.data.characters.length ? 'The whole party is in this fight.' : 'Nobody in the campaign has a character yet.'}
            </span>
          )}
        </div>
      ) : (
        <p className="muted small">The party joins once you move this fight into a campaign.</p>
      )}

      <p className="muted small">
        {campaignId
          ? 'The party joins every new fight. Press × to take out anyone who isn’t playing tonight. '
          : ''}
        {encounter.status === 'active'
          ? 'Anyone added now rolls initiative as they join.'
          : 'When everyone’s in, press Roll initiative. You can type over any number after.'}
      </p>
    </div>
  );
}
