import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { CoverLayout } from '../components/Book.jsx';
import { homeFor } from '../paths.js';

export default function NotFound() {
  const { user } = useAuth();
  return (
    <CoverLayout cover={<p className="cover-title small">Grimoire</p>}>
      <div className="page">
        <h1 className="title small">This page is blank</h1>
        <p className="muted">Nothing is written here. Perhaps it was torn out.</p>
        {/* Someone logged in goes back to their own book instead of the cover. */}
        <Link to={user ? homeFor(user) : '/'} className="button">
          {user ? 'Back to your book' : 'Back to the start'}
        </Link>
      </div>
    </CoverLayout>
  );
}
