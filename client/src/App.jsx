import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import TopBar from './components/TopBar.jsx';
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
  return (
    <>
      <TopBar />
      <main className="desk">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />

          {/* Pages inside here need the user to be logged in. */}
          <Route element={<ProtectedRoute />}>
            <Route path="/campaigns" element={<Campaigns />} />
            <Route path="/campaigns/:id" element={<CampaignPage />} />
            <Route path="/campaigns/:id/combat" element={<EncountersPage />} />
            <Route path="/campaigns/:id/bestiary" element={<BestiaryPage />} />
            <Route path="/campaigns/:id/notes" element={<NotesPage />} />
            <Route path="/characters/:id" element={<CharacterSheet />} />
            <Route path="/characters/:id/edit" element={<CharacterCreator />} />
            <Route path="/campaigns/:campaignId/characters/new" element={<CharacterCreator />} />
            <Route path="/rules" element={<RulesSearch />} />
            <Route path="/rules/entry/*" element={<RuleEntry />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/dice" element={<DicePage />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
