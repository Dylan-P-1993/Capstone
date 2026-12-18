import { Link } from 'react-router-dom';

/** Small links under every page to the privacy policy and terms. */
export default function Footer() {
  return (
    <footer className="site-footer">
      <Link to="/tools">Free tools</Link>
      <span aria-hidden="true">·</span>
      <Link to="/privacy">Privacy</Link>
      <span aria-hidden="true">·</span>
      <Link to="/terms">Terms</Link>
      <span aria-hidden="true">·</span>
      <span>Not affiliated with Paizo Inc.</span>
    </footer>
  );
}
