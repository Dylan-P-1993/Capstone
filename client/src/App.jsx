import { useEffect, useRef } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import TopBar from './components/TopBar.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';
import CampaignBook, { CampaignHome, MySheet } from './campaign/CampaignBook.jsx';
import Landing from './pages/Landing.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Campaigns from './pages/Campaigns.jsx';
import CampaignPage from './pages/CampaignPage.jsx';
import RulesSearch from './pages/RulesSearch.jsx';
import RuleEntry from './pages/RuleEntry.jsx';
import Bookmarks from './pages/Bookmarks.jsx';
import CharacterSheet from './pages/CharacterSheet.jsx';
import CharacterCreator from './pages/CharacterCreator.jsx';
import EncountersPage from './pages/EncountersPage.jsx';
import BestiaryPage from './pages/BestiaryPage.jsx';
import NotesPage from './pages/NotesPage.jsx';
import DicePage from './pages/DicePage.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  const main = useMainFocus();
  return (
    <>
      <a href="#main" className="skip-link">Skip to the page</a>
      <TopBar />
      <OfflineBanner />
      <main className="desk" id="main" tabIndex={-1} ref={main}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />

          {/* The rules library is open to everyone, with or without an account. */}
          <Route path="/rules" element={<RulesSearch />} />
          <Route path="/rules/entry/*" element={<RuleEntry />} />

          {/* Pages inside here need the user to be logged in. */}
          <Route element={<ProtectedRoute />}>
            <Route path="/campaigns" element={<Campaigns />} />

            {/* Every page inside a campaign gets the ribbon tabs and the combat strip. */}
            <Route path="/campaigns/:id" element={<CampaignBook />}>
              <Route index element={<CampaignHome />} />
              <Route path="sheet" element={<MySheet />} />
              <Route path="party" element={<CampaignPage />} />
              <Route path="characters/:characterId" element={<CharacterSheet />} />
              <Route path="combat" element={<EncountersPage />} />
              <Route path="bestiary" element={<BestiaryPage />} />
              <Route path="rules" element={<RulesSearch />} />
              <Route path="rules/entry/*" element={<RuleEntry />} />
              <Route path="notes" element={<NotesPage />} />
            </Route>
            <Route path="/campaigns/:campaignId/characters/new" element={<CharacterCreator />} />

            {/* Older character links still work: the sheet sends them on to the campaign's address. */}
            <Route path="/characters/:characterId" element={<CharacterSheet />} />
            <Route path="/characters/:id/edit" element={<CharacterCreator />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/dice" element={<DicePage />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}

// Browser tab titles for pages outside a campaign. Campaign pages set their own.
const TITLES = [
  [/^\/$/, null],
  [/^\/login/, 'Log in'],
  [/^\/register/, 'Sign up'],
  [/^\/campaigns$/, 'Your campaigns'],
  [/^\/campaigns\/\d+\/characters\/new$/, 'Create a character'],
  [/^\/characters\/\d+\/edit$/, 'Change build'],
  [/^\/rules\/entry\//, 'Rule'],
  [/^\/rules/, 'Rules library'],
  [/^\/bookmarks/, 'Bookmarks'],
  [/^\/dice/, 'Dice'],
];

/** Moves keyboard and screen reader focus to the new page after each page change, like a normal website. */
function useMainFocus() {
  const { pathname } = useLocation();
  const ref = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    const match = TITLES.find(([pattern]) => pattern.test(pathname));
    if (match) document.title = match[1] ? `${match[1]} · Grimoire` : 'Grimoire';
    else if (!/^\/campaigns\/\d+/.test(pathname)) document.title = 'Grimoire';
  }, [pathname]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ref.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);
  return ref;
}
