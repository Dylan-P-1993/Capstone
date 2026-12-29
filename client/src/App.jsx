import { useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import TopBar from './components/TopBar.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';
import PageError from './components/PageError.jsx';
import AdBar from './components/AdBar.jsx';
import { GmBook, LibraryBook, PlayerBook, ToHome } from './books/HomeBooks.jsx';
import CampaignBook, { CampaignHome, MySheet } from './campaign/CampaignBook.jsx';
import Landing from './pages/Landing.jsx';
import AuthPage from './pages/AuthPage.jsx';
import { ForgotPassword, ResetPassword } from './pages/PasswordReset.jsx';
import Campaigns from './pages/Campaigns.jsx';
import MyCharacters from './pages/MyCharacters.jsx';
import CampaignPage from './pages/CampaignPage.jsx';
import RulesSearch from './pages/RulesSearch.jsx';
import RuleEntry from './pages/RuleEntry.jsx';
import CharacterSheet, { CharacterRedirect } from './pages/CharacterSheet.jsx';
import CharacterCreator from './pages/CharacterCreator.jsx';
import LevelUp from './pages/LevelUp.jsx';
import CompanionSheet from './pages/CompanionSheet.jsx';
import EncountersPage from './pages/EncountersPage.jsx';
import MapPage from './pages/MapPage.jsx';
import WorldPage from './pages/WorldPage.jsx';
import PreparedEncounters from './pages/PreparedEncounters.jsx';
import BestiaryPage from './pages/BestiaryPage.jsx';
import NotesPage from './pages/NotesPage.jsx';
import DicePage from './pages/DicePage.jsx';
import NotFound from './pages/NotFound.jsx';
import { PrivacyPage, TermsPage } from './pages/Legal.jsx';
import ToolsBook, { EncounterCalculator, PointBuyCalculator, ToolsHome } from './pages/Tools.jsx';
import Footer from './components/Footer.jsx';
import RuleMenu from './components/RuleMenu.jsx';
import RuleFinder from './rules/RuleFinder.jsx';

// The rules library appears in every book, so its two pages are listed once here.
const rulesRoutes = (
  <>
    <Route path="rules" element={<RulesSearch />} />
    <Route path="rules/entry/*" element={<RuleEntry />} />
    <Route path="rules/find" element={<RuleFinder />} />
  </>
);

export default function App() {
  const main = useMainFocus();
  // A page that breaks shows a way out; moving to another page starts fresh.
  const { pathname } = useLocation();
  return (
    <>
      <a href="#main" className="skip-link">Skip to the page</a>
      <TopBar />
      <OfflineBanner />
      <main className="desk" id="main" tabIndex={-1} ref={main}>
        <PageError at={pathname}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          {/* Free calculators, open to everyone. */}
          <Route path="/tools" element={<ToolsBook />}>
            <Route index element={<ToolsHome />} />
            <Route path="encounter" element={<EncounterCalculator />} />
            <Route path="point-buy" element={<PointBuyCalculator />} />
          </Route>

          {/* The rules library is open to everyone, with or without an account. */}
          <Route element={<LibraryBook />}>{rulesRoutes}</Route>

          {/* Pages inside here need the user to be logged in. */}
          <Route element={<ProtectedRoute />}>
            {/* A player's own book. */}
            <Route path="/play" element={<PlayerBook />}>
              <Route index element={<MyCharacters />} />
              <Route path="characters/new" element={<CharacterCreator />} />
              <Route path="characters/:characterId" element={<CharacterSheet />} />
              <Route path="characters/:characterId/edit" element={<CharacterCreator />} />
              <Route path="characters/:characterId/level-up" element={<LevelUp />} />
              <Route path="characters/:characterId/companions/:companionId" element={<CompanionSheet />} />
              <Route path="campaigns" element={<Campaigns />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="dice" element={<DicePage />} />
              {rulesRoutes}
            </Route>

            {/* A GM's own book. */}
            <Route path="/gm" element={<GmBook />}>
              <Route index element={<Campaigns />} />
              <Route path="encounters" element={<PreparedEncounters />} />
              <Route path="bestiary" element={<BestiaryPage />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="dice" element={<DicePage />} />
              {rulesRoutes}
            </Route>

            {/* A campaign's book, with different ribbons for players and the GM. */}
            <Route path="/campaigns/:id" element={<CampaignBook />}>
              <Route index element={<CampaignHome />} />
              <Route path="sheet" element={<MySheet />} />
              <Route path="party" element={<CampaignPage />} />
              <Route path="characters/new" element={<CharacterCreator />} />
              <Route path="characters/:characterId" element={<CharacterSheet />} />
              <Route path="characters/:characterId/edit" element={<CharacterCreator />} />
              <Route path="characters/:characterId/level-up" element={<LevelUp />} />
              <Route path="characters/:characterId/companions/:companionId" element={<CompanionSheet />} />
              <Route path="combat" element={<EncountersPage />} />
              <Route path="map" element={<MapPage />} />
              <Route path="world" element={<WorldPage />} />
              <Route path="world/items" element={<WorldPage library />} />
              <Route path="world/npc/new" element={<CharacterCreator npc />} />
              <Route path="world/:pageId" element={<WorldPage />} />
              <Route path="bestiary" element={<BestiaryPage />} />
              <Route path="notes" element={<NotesPage />} />
              {rulesRoutes}
            </Route>

            {/* Older addresses still work by opening the same thing in the user's book. */}
            <Route path="/campaigns" element={<ToHome section="campaigns" />} />
            <Route path="/campaigns/:campaignId/characters/new" element={<OldCreatorLink />} />
            <Route path="/characters/:characterId" element={<CharacterRedirect />} />
            <Route path="/characters/:characterId/edit" element={<CharacterRedirect edit />} />
            <Route path="/bookmarks" element={<ToHome section="rules" />} />
            <Route path="/dice" element={<ToHome section="dice" />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
        </PageError>
      </main>
      <Footer />
      <AdBar />
      <RuleMenu />
    </>
  );
}

/** The old campaign creator address, which now lives inside the campaign's book. */
function OldCreatorLink() {
  const { campaignId } = useParams();
  return <Navigate to={`/campaigns/${campaignId}/characters/new`} replace />;
}

// Browser tab titles for pages outside a campaign. Campaign pages set their own.
const TITLES = [
  [/^\/$/, null],
  [/^\/login/, 'Log in'],
  [/^\/register/, 'Sign up'],
  [/^\/forgot-password/, 'Forgot password'],
  [/^\/reset-password/, 'New password'],
  [/^\/privacy/, 'Privacy policy'],
  [/^\/terms/, 'Terms of service'],
  [/^\/tools\/encounter/, 'Encounter calculator'],
  [/^\/tools\/point-buy/, 'Point-buy calculator'],
  [/^\/tools/, 'Free tools'],
  [/^\/(play|gm)\/rules\/entry\/|^\/rules\/entry\//, 'Rule'],
  [/^\/(play|gm)\/rules|^\/rules/, 'Rules library'],
  [/^\/play\/characters\/new$/, 'Create a character'],
  [/^\/play\/characters\/\d+\/edit$/, 'Change build'],
  [/^\/play\/characters\/\d+\/level-up$/, 'Level up'],
  [/^\/play\/characters/, 'Character'],
  [/^\/play$/, 'Your characters'],
  [/^\/play\/campaigns/, 'Your campaigns'],
  [/^\/gm$/, 'Your campaigns'],
  [/^\/gm\/encounters/, 'Encounters'],
  [/^\/gm\/bestiary/, 'Bestiary'],
  [/^\/(play|gm)\/notes/, 'Notes'],
  [/^\/(play|gm)\/dice/, 'Dice'],
  // Anything left outside a campaign is the blank page.
  [/^\/(?!campaigns\/\d)/, 'Page not found'],
];

/** Moves keyboard and screen reader focus to the new page after each page change, like a normal website. */
function useMainFocus() {
  const { pathname } = useLocation();
  const ref = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    const match = TITLES.find(([pattern]) => pattern.test(pathname));
    if (match) document.title = match[1] ? `${match[1]} · Grimoire` : 'Grimoire · Pathfinder table companion';
    else if (!/^\/campaigns\/\d+/.test(pathname)) document.title = 'Grimoire';
  }, [pathname]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ref.current?.focus({ preventScroll: true });
    // An address with #part-of-the-page scrolls there instead, like a class feature in its class's rules.
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);
  return ref;
}
