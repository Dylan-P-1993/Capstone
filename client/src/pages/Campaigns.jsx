import { useAuth } from '../auth/AuthContext.jsx';

/** The logged-in home page. The campaign list and the create and join forms come in ticket 7. */
export default function Campaigns() {
  const { user } = useAuth();
  return (
    <div className="book single">
      <div className="page">
        <p className="eyebrow">Your campaigns</p>
        <h1 className="title small">Welcome, {user.username}</h1>
        <p className="muted">Your campaigns will be listed here.</p>
      </div>
    </div>
  );
}
