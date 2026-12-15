import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

export default function TopBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const logOut = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="topbar">
      <Link to={user ? '/campaigns' : '/'} className="brand">
        Grimoire
      </Link>
      <nav className="topbar-nav" aria-label="Main">
        {user ? (
          <>
            <NavLink to="/campaigns" end>
              Campaigns
            </NavLink>
            <NavLink to="/rules">Rules</NavLink>
            <NavLink to="/bookmarks">Bookmarks</NavLink>
            <NavLink to="/dice">Dice</NavLink>
            <span className="topbar-user">{user.username}</span>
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
