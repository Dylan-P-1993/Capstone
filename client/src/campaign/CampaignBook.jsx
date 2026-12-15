import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { api, saveCharactersAhead } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { usePoll } from '../hooks/usePoll.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';

const PLAYER_TABS = [
  ['sheet', 'Character'],
  ['party', 'Party'],
  ['combat', 'Initiative'],
  ['rules', 'Rules'],
  ['notes', 'Notes'],
];
const GM_TABS = [
  ['party', 'Party'],
  ['combat', 'Encounters'],
  ['bestiary', 'Bestiary'],
  ['rules', 'Rules'],
  ['notes', 'Notes'],
];

/** The campaign info every campaign page shares: name, my role, members and their characters. */
export const useCampaign = () => useOutletContext();

/**
 * Wraps every page inside a campaign: ribbon tabs on top, a page turn when the tab changes,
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
    const label = tabs.find(([path]) => path === section)?.[1] || (section === 'characters' ? 'Character' : 'Campaign');
    document.title = `${label} · ${campaignName} · Grimoire`;
  }, [campaignName, section, tabs]);

  // Save my characters in this campaign, so their sheets open even without a connection.
  const myCharacterIds = fresh.data?.members.find((m) => m.id === user.id)?.characters.map((c) => c.id).join(',') ?? '';
  useEffect(() => {
    if (myCharacterIds) saveCharactersAhead(myCharacterIds.split(',').map(Number));
  }, [myCharacterIds]);

  if (fresh.error) {
    return (
      <div className="book single">
        <div className="page">
          <ErrorNote error={fresh.error} />
          <p><Link to="/campaigns">Back to your campaigns</Link></p>
        </div>
      </div>
    );
  }
  if (!fresh.data) return <Loading />;

  const { campaign, members } = fresh.data;
  const isGM = campaign.role === 'gm';
  const myCharacters = members.find((m) => m.id === user.id)?.characters || [];
  // A character page is under my Character tab when it's mine, and under Party when it's someone else's.
  const viewing = section === 'characters' ? Number(pathname.split('/')[4]) : null;
  const activeTab = section === 'characters' ? (!isGM && myCharacters.some((c) => c.id === viewing) ? 'sheet' : 'party') : section;

  return (
    <div className="campaign-book">
      <div className="book-head">
        <p className="book-title">{campaign.name}</p>
        <nav className="ribbons" aria-label="Campaign sections">
          {(isGM ? GM_TABS : PLAYER_TABS).map(([path, label]) => (
            <Link
              key={path}
              to={`/campaigns/${id}/${path}`}
              className={`ribbon ${activeTab === path ? 'active' : ''}`}
              aria-current={activeTab === path ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      {/* A new key on each tab replays the page-turn animation. */}
      <div className="page-turn" key={activeTab}>
        <Outlet context={{ campaign, members, myCharacters, reloadCampaign: reload }} />
      </div>
      {section !== 'combat' && <CombatStrip campaignId={id} me={user} />}
    </div>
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

/** The Character tab: opens my character, or offers to make one. */
export function MySheet() {
  const { campaign, myCharacters } = useCampaign();
  if (myCharacters.length) {
    return <Navigate to={`/campaigns/${campaign.id}/characters/${myCharacters[0].id}`} replace />;
  }
  return (
    <div className="book single">
      <div className="page empty-state">
        <h1 className="title small">No character yet</h1>
        <p className="muted">Build one in six steps. The sheet works out the numbers for you.</p>
        <Link to={`/campaigns/${campaign.id}/characters/new`} className="button">
          Create a character
        </Link>
      </div>
    </div>
  );
}
