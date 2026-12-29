import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { api, saveCharactersAhead } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { usePoll } from '../hooks/usePoll.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import Book, { Spread } from '../components/Book.jsx';
import { useApi } from '../hooks/useApi.js';
import { homeFor } from '../paths.js';

const PLAYER_TABS = [
  ['sheet', 'Character', 'Sheet'],
  ['party', 'Party'],
  ['combat', 'Initiative', 'Fight'],
  ['map', 'Map'],
  ['world', 'World'],
  ['rules', 'Rules'],
  ['notes', 'Notes'],
];
const GM_TABS = [
  ['party', 'Party'],
  ['combat', 'Encounters', 'Fights'],
  ['map', 'Map'],
  ['world', 'World'],
  ['bestiary', 'Bestiary'],
  ['rules', 'Rules'],
  ['notes', 'Notes'],
];

/** The campaign info every campaign page shares: name, my role, members and their characters. */
export const useCampaign = () => useOutletContext();

/**
 * Wraps every page inside a campaign in its own book: ribbon tabs down the right edge, a page turn when the tab changes,
 * and the combat strip at the bottom while a fight is running.
 */
export default function CampaignBook() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const [info, setInfo] = useState({ id: null, data: null, error: null });

  // Loads the campaign again on every page change, so the tabs know about new or deleted characters.
  // The last copy stays on screen while it loads, so pages don't flash.
  const reload = useCallback(() => {
    const controller = new AbortController();
    api(`/campaigns/${id}`, { signal: controller.signal })
      .then((data) => setInfo({ id, data, error: null }))
      .catch((err) => err.name !== 'AbortError' && setInfo({ id, data: null, error: err }));
    return controller;
  }, [id]);
  useEffect(() => {
    const controller = reload();
    return () => controller.abort();
  }, [reload, pathname]);

  const section = pathname.split('/')[3] || '';
  const fresh = info.id === id ? info : { data: null, error: null };

  // Names the tab and campaign in the browser tab, so screen reader users know where they are.
  const tabs = fresh.data?.campaign.role === 'gm' ? GM_TABS : PLAYER_TABS;
  const campaignName = fresh.data?.campaign.name;
  useEffect(() => {
    if (!campaignName) return;
    const label = pathname.endsWith('/world/npc/new') ? 'Make an NPC'
      : tabs.find(([path]) => path === section)?.[1] || (section === 'characters' ? 'Character' : 'Campaign');
    document.title = `${label} · ${campaignName} · Grimoire`;
  }, [campaignName, section, tabs, pathname]);

  // Save my characters in this campaign, so their sheets open even without a connection.
  const myCharacterIds = fresh.data?.members.find((m) => m.id === user.id)?.characters.map((c) => c.id).join(',') ?? '';
  useEffect(() => {
    if (myCharacterIds) saveCharactersAhead(myCharacterIds.split(',').map(Number));
  }, [myCharacterIds]);

  if (fresh.error) {
    return (
      <div className="loose-page">
        {[403, 404].includes(fresh.error.status) ? (
          <p className="error-note" role="alert">This campaign doesn’t exist, or you’re not in it. Ask your GM for a new invite code.</p>
        ) : (
          <ErrorNote error={fresh.error} />
        )}
        <p><Link to={homeFor(user)}>Back to your book</Link></p>
      </div>
    );
  }
  if (!fresh.data) return <Loading label="Opening the campaign…" />;

  const { campaign, members } = fresh.data;
  const isGM = campaign.role === 'gm';
  const myCharacters = members.find((m) => m.id === user.id)?.characters || [];
  // A character page is under my Character tab when it's mine, and under Party when it's someone else's.
  const viewing = section === 'characters' ? Number(pathname.split('/')[4]) : null;
  const mine = myCharacters.some((c) => c.id === viewing) || pathname.endsWith('/characters/new');
  const activeTab = section === 'characters' ? (!isGM && mine ? 'sheet' : 'party') : section;
  const ribbonTabs = (isGM ? GM_TABS : PLAYER_TABS).map(([path, label, short]) => ({
    to: `/campaigns/${id}/${path}`, label, short, active: activeTab === path,
  }));
  const gmName = members.find((m) => m.role === 'gm')?.username;

  return (
    <>
      <Book
        title={campaign.name}
        subtitle={isGM ? 'You run this campaign' : `Run by ${gmName}`}
        back={{ to: isGM ? '/gm' : '/play/campaigns', label: 'Your book' }}
        tabs={ribbonTabs}
        turnKey={activeTab}
      >
        <Outlet context={{ campaign, members, myCharacters, reloadCampaign: reload }} />
      </Book>
      {section !== 'combat' && <CombatStrip campaignId={id} me={user} />}
    </>
  );
}

/** A bar along the bottom showing the round and whose turn it is, while a fight is running. */
function CombatStrip({ campaignId, me }) {
  const live = usePoll(`/campaigns/${campaignId}/encounters/active`);
  const fight = live.data?.encounter;
  if (!fight || fight.status !== 'active') return null;

  const acting = fight.combatants.find((c) => c.id === fight.currentCombatantId);
  const mine = acting && acting.ownerId === me.id;
  return (
    <>
      {/* Leaves room at the bottom so the strip never covers the end of the page. */}
      <div className="strip-spacer" />
      <aside className={`combat-strip ${mine ? 'my-turn' : ''}`} aria-label="Fight in progress">
        <span className="strip-round">Round {fight.round}</span>
        {/* Screen readers hear when the turn changes. */}
        <span className="strip-whose" aria-live="polite">
          {acting ? (mine ? `Your turn: ${acting.name}` : `${acting.name}’s turn`) : fight.name}
        </span>
        <Link to={`/campaigns/${campaignId}/combat`} className="strip-link">
          Open the fight
        </Link>
      </aside>
    </>
  );
}

/** Opening a campaign sends players to their character and the GM to the party page. */
export function CampaignHome() {
  const { campaign } = useCampaign();
  return <Navigate to={`/campaigns/${campaign.id}/${campaign.role === 'gm' ? 'party' : 'sheet'}`} replace />;
}

/** The Character tab: opens my character, or offers to make one or bring one I already have. */
export function MySheet() {
  const { campaign, myCharacters, reloadCampaign } = useCampaign();
  const navigate = useNavigate();
  const mine = useApi(myCharacters.length ? null : '/characters');
  const [error, setError] = useState(null);
  const [bringing, setBringing] = useState(null);
  if (myCharacters.length) {
    return <Navigate to={`/campaigns/${campaign.id}/characters/${myCharacters[0].id}`} replace />;
  }
  const free = (mine.data?.characters || []).filter((c) => !c.campaignId);

  const bring = async (characterId) => {
    setError(null);
    setBringing(characterId);
    try {
      await api(`/characters/${characterId}/campaign`, { method: 'PATCH', body: { campaignId: campaign.id } });
      reloadCampaign();
      navigate(`/campaigns/${campaign.id}/characters/${characterId}`);
    } catch (err) {
      setError(err);
      setBringing(null);
    }
  };

  return (
    <Spread
      left={
        <div className="empty-state">
          <h1 className="title small">No character yet</h1>
          <p className="muted">Build one in a few short steps. The sheet works out the numbers for you.</p>
          <Link to={`/campaigns/${campaign.id}/characters/new`} className="button">
            Create a character
          </Link>
        </div>
      }
      right={
        <>
          <h2>Bring a character you already have</h2>
          {mine.loading && <Loading />}
          <ErrorNote error={mine.error || error} />
          {mine.data && !free.length && (
            <p className="muted">All your characters are already in campaigns. Make a new one on the left.</p>
          )}
          <ul className="member-list">
            {free.map((c) => (
              <li key={c.id}>
                <span>
                  <strong>{c.name}</strong>{' '}
                  <span className="muted">{c.race} {c.classes.map((k) => `${k.name} ${k.levels}`).join(' / ')}</span>
                </span>
                <button type="button" className="button small" onClick={() => bring(c.id)} disabled={bringing !== null}>
                  {bringing === c.id ? 'Bringing…' : 'Bring in'}
                </button>
              </li>
            ))}
          </ul>
        </>
      }
    />
  );
}
