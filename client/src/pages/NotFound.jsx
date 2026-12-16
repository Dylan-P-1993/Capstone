import { Link } from 'react-router-dom';
import { CoverLayout } from '../components/Book.jsx';

export default function NotFound() {
  return (
    <CoverLayout cover={<p className="cover-title small">Grimoire</p>}>
      <div className="page">
        <h1 className="title small">This page is blank</h1>
        <p className="muted">Nothing is written here. Perhaps it was torn out.</p>
        <Link to="/" className="button">
          Back to the start
        </Link>
      </div>
    </CoverLayout>
  );
}
