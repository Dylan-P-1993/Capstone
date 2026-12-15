import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

/** The front page for visitors. Logged-in users go straight to their campaigns. */
export default function Landing() {
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to="/campaigns" replace />;

  return (
    <div className="book single landing">
      <div className="page">
        <p className="eyebrow">A table companion for Pathfinder</p>
        <h1 className="title">Grimoire</h1>
        <p className="lede">
          Character sheets that do the math, a searchable library of more than 28,000 rules entries, and a live
          initiative and health tracker the whole table can see.
        </p>
        <div className="actions">
          <Link to="/register" className="button">
            Start a campaign
          </Link>
          <Link to="/login" className="button ghost">
            Log in
          </Link>
          <Link to="/rules" className="button ghost">
            Browse the rules
          </Link>
        </div>
        <ul className="feature-list">
          <li>
            <strong>Players</strong> keep a sheet that works out AC, saves, attacks and skills for them.
          </li>
          <li>
            <strong>GMs</strong> run encounters and track every combatant’s health and conditions.
          </li>
          <li>
            <strong>Everyone</strong> can look up any feat, spell or rule in the middle of a session.
          </li>
        </ul>
      </div>
    </div>
  );
}
