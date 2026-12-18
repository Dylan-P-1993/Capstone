import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { homeFor } from '../paths.js';
import Book from '../components/Book.jsx';
import PlanBanner from '../components/PlanBanner.jsx';

const PLAYER_TABS = [
  { to: '/play', label: 'Characters', end: true },
  { to: '/play/campaigns', label: 'Campaigns' },
  { to: '/play/notes', label: 'Notes' },
  { to: '/play/rules', label: 'Rules' },
  { to: '/play/dice', label: 'Dice' },
];

const GM_TABS = [
  { to: '/gm', label: 'Campaigns', end: true },
  { to: '/gm/encounters', label: 'Encounters' },
  { to: '/gm/bestiary', label: 'Bestiary' },
  { to: '/gm/notes', label: 'Notes' },
  { to: '/gm/rules', label: 'Rules' },
  { to: '/gm/dice', label: 'Dice' },
];

/** The same section in the other kind of book, if both have it (notes, rules, dice), or else that book's first page. */
function sameSectionIn(home, pathname, search) {
  const shared = pathname.match(/^\/(?:play|gm)(\/(?:notes|rules|dice)(?:\/.*)?)$/);
  return shared ? `${home}${shared[1]}${search}` : home;
}

/** A player's own book: their characters, campaigns, notes, rules and dice. GM accounts go to theirs. */
export function PlayerBook() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  if (user.accountType !== 'player') return <Navigate to={sameSectionIn('/gm', pathname, search)} replace />;
  // Character pages stay under the Characters ribbon.
  const tabs = PLAYER_TABS.map((t) => (t.to === '/play' ? { ...t, active: pathname === '/play' || pathname.startsWith('/play/characters') } : t));
  return (
    <Book title={`${user.username}’s book`} subtitle="Player" tabs={tabs} turnKey={pathname.split('/')[2] || 'home'}>
      <Outlet />
    </Book>
  );
}

/** A GM's own book: campaigns, prepared encounters, the bestiary, notes, rules and dice. Player accounts go to theirs. */
export function GmBook() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  if (user.accountType !== 'gm') return <Navigate to={sameSectionIn('/play', pathname, search)} replace />;
  return (
    <Book title={`${user.username}’s book`} subtitle="Game Master" tabs={GM_TABS} turnKey={pathname.split('/')[2] || 'home'}
      banner={<PlanBanner />}>
      <Outlet />
    </Book>
  );
}

/** The rules library for visitors. Logged-in users read it inside their own book. */
export function LibraryBook() {
  const { user, loading } = useAuth();
  const { pathname, search } = useLocation();
  if (loading) return null;
  if (user) return <Navigate to={`${homeFor(user)}${pathname}${search}`} replace />;
  return (
    <Book title="The Rules Library" subtitle="Pathfinder 1st Edition" tabs={[{ to: '/rules', label: 'Rules' }]} turnKey="rules">
      <Outlet />
    </Book>
  );
}

/** Old addresses like /campaigns and /dice open the same section of the user's own book. */
export function ToHome({ section = '' }) {
  const { user } = useAuth();
  const home = homeFor(user);
  // A GM's campaigns are the first page of their book; a player's have their own tab.
  const path = section === 'campaigns' ? (home === '/gm' ? '/gm' : '/play/campaigns') : `${home}${section ? `/${section}` : ''}`;
  return <Navigate to={path} replace />;
}
