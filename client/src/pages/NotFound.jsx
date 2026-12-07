import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="book single narrow">
      <div className="page empty-state">
        <h1 className="title small">This page is blank</h1>
        <p className="muted">Nothing is written here. Perhaps it was torn out.</p>
        <Link to="/" className="button">
          Back to the start
        </Link>
      </div>
    </div>
  );
}
