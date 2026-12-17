import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { homeFor } from '../paths.js';

/** The bar across the top. Inside a book, the ribbon tabs do the rest of the navigating. */
export default function TopBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const logOut = () => {
    logout();
    navigate('/', { state: { notice: 'You’re logged out. See you at the next session.' } });
  };

  return (
    <header className="topbar">
      <Link to={user ? homeFor(user) : '/'} className="brand">
        Grimoire
      </Link>
      <nav className="topbar-nav" aria-label="Main">
        {user ? (
          <>
            <NavLink to={homeFor(user)} end className="topbar-home">
              Your book
            </NavLink>
            <span className="topbar-user">
              {user.username}{' '}
              <span className={`role-badge ${user.accountType}`}>{user.accountType === 'gm' ? 'GM' : 'Player'}</span>
            </span>
            <button type="button" className="link-button" onClick={logOut}>
              Log out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/rules">Rules</NavLink>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register" className="button small">
              Sign up
            </NavLink>
          </>
        )}
      </nav>
    </header>
  );
}
