import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import TopBar from './components/TopBar.jsx';
import Landing from './pages/Landing.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Campaigns from './pages/Campaigns.jsx';
import CampaignPage from './pages/CampaignPage.jsx';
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
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
